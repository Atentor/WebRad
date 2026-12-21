import type { CodexRequestUsage, CodexTokenCounts } from '../shared/codex-request-usage';

export const emptyTokenCounts: CodexTokenCounts = {
  inputTokens: 0,
  cachedInputTokens: 0,
  outputTokens: 0,
  reasoningOutputTokens: 0,
};

interface MeteredTurn {
  readonly baseline: CodexTokenCounts | undefined;
  latest?: CodexTokenCounts;
}

/** The app server reports cumulative thread totals, including intermediate tool rounds. */
export class CodexRequestMeter {
  readonly #turns: MeteredTurn[] = [];
  #imagesSent = 0;
  #imagesReused = 0;
  #componentOutline: CodexRequestUsage['componentOutline'];
  #lastDraftRejected = false;
  #draftRetries = 0;

  recordComponentOutline(included: number, total: number): void {
    this.#componentOutline = { included, total };
  }

  startTurn(baseline: CodexTokenCounts | undefined): (usage: CodexTokenCounts) => void {
    this.#lastDraftRejected = false;
    const turn: MeteredTurn = { baseline };
    this.#turns.push(turn);
    return (usage) => {
      turn.latest = usage;
    };
  }

  recordCanvas(sentImage: boolean): void {
    if (sentImage) this.#imagesSent++;
    else this.#imagesReused++;
  }

  recordDraftCheck(valid: boolean): void {
    if (this.#lastDraftRejected) this.#draftRetries++;
    this.#lastDraftRejected = !valid;
  }

  snapshot(): CodexRequestUsage {
    const tokens = { ...emptyTokenCounts };
    let reportedTurns = 0;
    for (const { baseline, latest } of this.#turns) {
      if (!baseline || !latest) continue;
      const input = latest.inputTokens - baseline.inputTokens;
      const cached = latest.cachedInputTokens - baseline.cachedInputTokens;
      const output = latest.outputTokens - baseline.outputTokens;
      const reasoning = latest.reasoningOutputTokens - baseline.reasoningOutputTokens;
      if (Math.min(input, cached, output, reasoning) < 0) continue;
      tokens.inputTokens += input;
      tokens.cachedInputTokens += cached;
      tokens.outputTokens += output;
      tokens.reasoningOutputTokens += reasoning;
      reportedTurns++;
    }
    return {
      turns: this.#turns.length,
      reportedTurns,
      repairs: this.#draftRetries + Math.max(0, this.#turns.length - 1),
      imagesSent: this.#imagesSent,
      imagesReused: this.#imagesReused,
      componentOutline: this.#componentOutline,
      ...(reportedTurns ? { tokens } : {}),
    };
  }
}
