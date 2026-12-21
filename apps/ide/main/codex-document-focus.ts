import type { ComponentNode, PageModel } from '@webrad/project-model';
import type { CodexGenerateRequest } from '../shared/codex-contracts';

// Compare whole words so Panel1 and Panel11 remain distinct.
function words(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function includesPhrase(prompt: string, phrase: string): boolean {
  return phrase.length > 0 && prompt.includes(` ${phrase} `);
}

const wholePage =
  /\b(?:toda (?:a |la )?(?:pagina|tela)|(?:pagina|tela) (?:inteira|toda|completa)|todo (?:o )?layout|(?:visual|layout) geral|(?:entire|whole|overall) (?:page|screen|layout|design)|(?:page|screen) wide)\b/u;
const pageMention = /\b(page|pagina|screen|tela)\b/u;
const followUp = /\b(agora|tambem|mesmo|mesma|nele|nela|now|also|same|again|ahora|tambien)\b/u;
const genericWords = new Set(
  'label group grupo panel painel popup page pagina button botao icon icone layout edit text texto title titulo caption size width height style styles estilo estilos para pelo pela pelos pelas mais menos como this that with from your into mais deixar deixe melhorar ajuste mudar altere'.split(
    ' ',
  ),
);

function componentCaptions(node: ComponentNode): string[] {
  return [node.props.caption, node.props.title, node.props.text, node.props.placeholder]
    .filter((label): label is string => typeof label === 'string')
    .map((label) => words(label.slice(0, 256)))
    .filter((label) => label.length >= 3);
}

/** An on-demand lookup can return multiple matches for the agent to inspect. */
export function codexComponentQuery(query: string): (node: ComponentNode) => boolean {
  const term = words(query);
  return (node) =>
    term.length > 0 &&
    [
      words(node.name),
      words(node.name.toLowerCase()),
      words(node.id),
      ...componentCaptions(node),
    ].some((field) => field.includes(term));
}

function promptTargets(page: PageModel, prompt: string): readonly string[] | undefined {
  const names: string[] = [];
  const captions: string[] = [];
  const parts: string[] = [];
  for (const node of page.components) {
    if (
      includesPhrase(prompt, words(node.name)) ||
      includesPhrase(prompt, words(node.name.toLowerCase())) ||
      includesPhrase(prompt, words(node.id))
    ) {
      names.push(node.id);
      continue;
    }
    const labels = componentCaptions(node);
    if (labels.some((label) => includesPhrase(prompt, label))) {
      captions.push(node.id);
      continue;
    }
    if (
      [words(node.name), ...labels].some((label) =>
        label
          .split(' ')
          .some(
            (word) => word.length >= 4 && !genericWords.has(word) && includesPhrase(prompt, word),
          ),
      )
    )
      parts.push(node.id);
  }
  if (names.length > 0) return names;
  if (captions.length > 0) return captions.length === 1 ? captions : [];
  if (parts.length > 0) return parts.length === 1 ? parts : [];
  return undefined;
}

/** A local retrieval hint. Changes can still address any component on the active page. */
export function codexFocusIds(request: CodexGenerateRequest, page: PageModel): readonly string[] {
  const prompt = ` ${words(request.prompt)} `;
  if (!prompt.trim() || wholePage.test(prompt)) return [];
  let targets = promptTargets(page, prompt);
  if (targets === undefined && pageMention.test(prompt)) return [];
  if (targets === undefined && request.selection.length > 0) {
    const existing = new Set(page.components.map((node) => node.id));
    targets = request.selection.filter((id) => existing.has(id));
  }
  if (targets === undefined && followUp.test(prompt)) {
    const previous = [...request.conversation].reverse().find((message) => message.role === 'user');
    if (previous) targets = promptTargets(page, ` ${words(previous.text)} `);
  }
  return !targets || targets.length > 8 || targets.includes(page.rootComponentId) ? [] : targets;
}

/** Include both ends of a long list so a broad outline can cover different page regions. */
function outlineIds(ids: readonly string[], limit: number): readonly string[] {
  if (ids.length <= limit) return ids;
  if (limit === 1) return ids.slice(0, 1);
  return Array.from(
    { length: limit },
    (_, i) => ids[Math.round((i * (ids.length - 1)) / (limit - 1))]!,
  );
}

/** Show target subtrees and ancestor layout, or the top-level outline for an open-ended request. */
export function codexContextNodes(page: PageModel, focus: readonly string[]): ComponentNode[] {
  const byId = new Map(page.components.map((node) => [node.id, node]));
  const root = byId.get(page.rootComponentId)!;
  if (focus.length === 0) {
    const sections = outlineIds(root.children, 12).map((id) => byId.get(id)!);
    const entries = outlineIds(
      sections.flatMap((node) => node.children),
      23 - sections.length,
    );
    return [root, ...sections, ...entries.map((id) => byId.get(id)!)];
  }
  const ids = new Set([root.id, ...focus]);
  const nearby = new Set<string>();
  for (const id of focus) {
    let child = byId.get(id);
    let depth = 0;
    while (child?.parentId) {
      const parent = byId.get(child.parentId)!;
      // A title may sit in a header group above the controls described by that title.
      if (depth < 2) {
        const position = parent.children.indexOf(child.id);
        for (const sibling of parent.children.slice(Math.max(0, position - 2), position + 3))
          nearby.add(sibling);
      }
      ids.add(parent.id);
      child = parent;
      depth++;
    }
  }
  const queue = [...focus];
  const expanded = new Set<string>();
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i]!;
    if (expanded.has(id)) continue;
    expanded.add(id);
    const node = byId.get(id)!;
    for (const child of node.children) {
      ids.add(child);
      queue.push(child);
    }
  }
  for (const id of nearby) ids.add(id);
  return Array.from(ids, (id) => byId.get(id)!);
}
