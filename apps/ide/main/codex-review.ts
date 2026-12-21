import type { CodexPlan, CodexProposal, CodexReviewRequest } from '../shared/codex-contracts';
import {
  CodexStyleReferenceError,
  codexDocument,
  prepareCodexEdits,
} from '../shared/codex-project-edits';
import { CodexInvalidEnumError } from '../shared/codex-values';
import { checkProjectTypes } from './compiler-service';

function mergeCodexStyleRepair(plan: CodexPlan, repair: CodexPlan): CodexPlan | undefined {
  const styleOperations = plan.operations.filter((operation) => operation.kind === 'style');
  if (repair.operations.length !== styleOperations.length) return undefined;
  const sameAssignments = repair.operations.every((operation, index) => {
    const original = styleOperations[index];
    return (
      operation.kind === 'style' &&
      original !== undefined &&
      original.component === operation.component &&
      (original.style === null) === (operation.style === null)
    );
  });
  if (!sameAssignments) return undefined;

  // Preserve operation order because assigning a style resets local style overrides.
  let styleIndex = 0;
  return {
    ...plan,
    styles: repair.styles,
    operations: plan.operations.map((operation) =>
      operation.kind === 'style' ? (repair.operations[styleIndex++] ?? operation) : operation,
    ),
  };
}

export function createCodexRepair(proposal: CodexProposal):
  | {
      readonly progress: string;
      readonly prompt: string;
      merge(plan: CodexPlan): CodexPlan | undefined;
    }
  | undefined {
  const diagnostic = proposal.diagnostics.find((item) => item.repair !== undefined);
  if (!diagnostic?.repair) return undefined;
  const { repair } = diagnostic;
  const { plan } = proposal;
  if (repair.kind === 'invalid-enum') {
    const { operationIndex, options } = repair;
    const operation = plan.operations[operationIndex];
    if (operation?.kind !== 'property' && operation?.kind !== 'layout') return undefined;
    return {
      progress: 'Asking Codex to correct an invalid property value…',
      prompt:
        'Return one operation using the same JSON schema. Preserve its target, kind and property. ' +
        'Set valueJson to the exact allowed value that best fits the original request. ' +
        'Set reviewedProposalId to null and leave styles and methods empty. The host will review the merged plan.\n' +
        `Invalid operation and its allowed values (data): ${JSON.stringify({ operation, options })}`,
      merge(revised) {
        const [replacement] = revised.operations;
        if (
          revised.operations.length !== 1 ||
          replacement?.kind !== operation.kind ||
          replacement.component !== operation.component ||
          replacement.property !== operation.property ||
          (operation.kind === 'layout' &&
            (replacement.kind !== 'layout' || replacement.section !== operation.section))
        ) {
          return undefined;
        }
        return {
          ...plan,
          operations: plan.operations.map((entry, index) =>
            index === operationIndex ? { ...operation, valueJson: replacement.valueJson } : entry,
          ),
        };
      },
    };
  }

  const styleOperations = plan.operations.filter((operation) => operation.kind === 'style');
  const addedComponents = plan.operations
    .filter((operation) => operation.kind === 'add')
    .map(({ name, componentType }) => ({ name, componentType }));
  return {
    progress: 'Asking Codex to repair the style references…',
    prompt:
      'The proposal failed local style validation. Return a repair using the same JSON schema. ' +
      'In operations, return only the supplied style operations in their original order, with the same targets. ' +
      'Keep valid references and null values, and correct invalid references without changing them to null. ' +
      'Return the complete list of needed new style definitions. Reuse compatible existing styles from MCP by ID and omit their definitions. ' +
      'Use unique names for new styles and exact component types. Leave methods empty and set reviewedProposalId to null. The host will review the merged plan.\n' +
      `First validation error (data): ${JSON.stringify(diagnostic.message)}\n` +
      `Proposal data: ${JSON.stringify({ styleOperations, styles: plan.styles, addedComponents })}`,
    merge: (revised) => mergeCodexStyleRepair(plan, revised),
  };
}

/** Pure preparation followed by an isolated type review; never executes app code. */
export async function reviewCodexProposal(
  request: CodexReviewRequest,
  signal: AbortSignal,
): Promise<CodexProposal> {
  signal.throwIfAborted();
  const base = {
    requestId: request.requestId,
    projectId: request.project.id,
    documentId: request.documentId,
    baseRevision: request.revision,
  };
  try {
    const { candidate, ...proposal } = prepareCodexEdits(
      request.project,
      request.documentId,
      request.userSources,
      request.plan,
    );
    const bindings = new Map<string, { componentId: string; eventName: string; method: string }>();
    for (const operation of request.plan.operations) {
      if (operation.kind !== 'event') continue;
      const node = proposal.page.components.find((item) =>
        operation.component === '$root'
          ? item.id === proposal.page.rootComponentId
          : item.name === operation.component || item.id === operation.component,
      );
      // Only surviving final bindings need a handler signature check. A later
      // operation can replace a binding or remove its component entirely.
      if (!node || node.events[operation.event] !== operation.method) continue;
      bindings.set(JSON.stringify([node.id, operation.event]), {
        componentId: node.id,
        eventName: operation.event,
        method: operation.method,
      });
    }
    const editedMethods = new Set(request.plan.methods.map((method) => method.name));
    for (const node of proposal.page.components) {
      for (const [eventName, method] of Object.entries(node.events)) {
        if (!method || !editedMethods.has(method)) continue;
        bindings.set(JSON.stringify([node.id, eventName]), {
          componentId: node.id,
          eventName,
          method,
        });
      }
    }
    const result =
      proposal.changes.length === 0
        ? null
        : await checkProjectTypes(
            candidate,
            {
              userSources: { ...request.userSources, [proposal.sourcePath]: proposal.sourceAfter },
              packageRoot: request.rootPath,
              assistantMethods: {
                [proposal.sourcePath]: request.plan.methods.map((method) => method.name),
              },
              assistantEvents: {
                [proposal.sourcePath]: [...bindings.values()],
              },
            },
            signal,
          );
    signal.throwIfAborted();
    return {
      ...proposal,
      ...base,
      diagnostics:
        result?.diagnostics
          .filter((item) => item.category === 'error')
          .map((item) => ({
            message: item.message,
            ...(item.line === undefined ? {} : { line: item.line }),
            ...(item.file === undefined ? {} : { file: item.file }),
          })) ?? [],
    };
  } catch (error) {
    signal.throwIfAborted();
    const document = codexDocument(request.project, request.documentId);
    const source = request.userSources[document.sourcePath] ?? '';
    // Keep invalid plans reviewable and available as feedback for the next turn.
    // No part of this fallback can be applied while a diagnostic is present.
    return {
      ...base,
      documentKind: document.kind,
      summary: request.plan.summary,
      plan: request.plan,
      page: document.page,
      styles: [],
      sourcePath: document.sourcePath,
      sourceBefore: source,
      sourceAfter: source,
      changes: [
        ...request.plan.operations.map((operation) =>
          operation.kind === 'add'
            ? `Add ${operation.componentType} “${operation.name}”`
            : `${operation.kind}: ${operation.component}`,
        ),
        ...request.plan.styles.map((style) => `Create style “${style.name}”`),
        ...request.plan.methods.map((method) => `Write typed method ${method.name}`),
      ],
      diagnostics: [
        {
          ...(error instanceof CodexStyleReferenceError
            ? { repair: { kind: 'missing-style' as const } }
            : {}),
          ...(error instanceof CodexInvalidEnumError
            ? {
                repair: {
                  kind: 'invalid-enum' as const,
                  operationIndex: error.operationIndex,
                  options: error.options,
                },
              }
            : {}),
          message:
            error instanceof Error
              ? error.message
              : 'The proposal could not be prepared. Ask Codex to revise it.',
        },
      ],
    };
  }
}

/** Reuse an accepted MCP review when Codex returns the same edits in its final response. */
export function createCodexPlanReviewer(
  request: Omit<CodexReviewRequest, 'plan'>,
  signal: AbortSignal,
): (plan: CodexPlan) => Promise<CodexProposal> {
  let latest: { key: string; result: Promise<CodexProposal> } | undefined;
  let queue = Promise.resolve();
  return async (plan) => {
    signal.throwIfAborted();
    const key = JSON.stringify([plan.operations, plan.styles, plan.methods]);
    if (latest?.key !== key) {
      const entry = {
        key,
        result: queue.then(() => reviewCodexProposal({ ...request, plan }, signal)),
      };
      latest = entry;
      queue = entry.result.then(
        (proposal) => {
          if (latest === entry && proposal.diagnostics.length > 0) latest = undefined;
        },
        () => {
          if (latest === entry) latest = undefined;
        },
      );
    }
    const proposal = await latest.result;
    signal.throwIfAborted();
    return { ...proposal, summary: plan.summary, plan };
  };
}
