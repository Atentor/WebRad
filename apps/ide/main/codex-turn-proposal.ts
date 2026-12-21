import { randomBytes } from 'node:crypto';
import { CodexFinalResponseSchema, type CodexPlan } from '../shared/codex-schema';

/** Receipts live only for one provider turn and its immutable project snapshot. */
export class CodexTurnProposal {
  #reviewed?: { readonly id: string; readonly plan: CodexPlan };

  public accept(plan: CodexPlan): string {
    const id = randomBytes(12).toString('base64url');
    this.#reviewed = { id, plan };
    return id;
  }

  public resolve(text: string): CodexPlan {
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      value = undefined;
    }
    // Older clients return only the inline plan. Repairs also use the inline form.
    const response = CodexFinalResponseSchema.safeParse(
      value !== null && typeof value === 'object' && !Array.isArray(value)
        ? { reviewedProposalId: null, ...value }
        : value,
    );
    if (!response.success)
      throw new Error('Codex did not return a valid WebRAD proposal. Try a more specific request.');
    const { reviewedProposalId, ...inline } = response.data;
    if (reviewedProposalId === null) return inline;
    if (this.#reviewed?.id !== reviewedProposalId)
      throw new Error('The proposal reference does not match the review for this turn.');
    if (inline.operations.length || inline.styles.length || inline.methods.length)
      throw new Error('A reviewed proposal reference cannot include other edits.');
    return { ...this.#reviewed.plan, summary: inline.summary };
  }
}
