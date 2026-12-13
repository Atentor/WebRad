import type { CodexLiveEntry } from '../shared/codex-contracts';

const DISPLAY_LIMIT = 8_000;
const ENTRY_LIMIT = 32;

// The structured response starts with its summary. Decode complete JSON string
// characters only, so a split escape never reveals raw proposal syntax.
export function readCodexDraftSummary(text: string): string {
  const source = text.slice(0, DISPLAY_LIMIT * 6 + 100);
  const encoded = source.match(
    // eslint-disable-next-line no-control-regex -- JSON strings exclude unescaped control characters.
    /^\s*\{\s*"summary"\s*:\s*"((?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*)/u,
  )?.[1];
  if (!encoded) return '';
  const summary = JSON.parse(`"${encoded}"`) as string;
  return summary.slice(0, DISPLAY_LIMIT).replace(/[\uD800-\uDBFF]$/u, '');
}

/** Bounded live text with coalesced updates across the Electron bridge. */
export class CodexLiveOutput {
  readonly #entries = new Map<string, CodexLiveEntry>();
  readonly #pending = new Map<string, CodexLiveEntry>();
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly emit: (entries: readonly CodexLiveEntry[]) => void) {}

  public append(id: string, kind: CodexLiveEntry['kind'], delta: string): void {
    this.replace(id, kind, (this.#entries.get(id)?.text ?? '') + delta);
  }

  public replace(id: string, kind: CodexLiveEntry['kind'], text: string): void {
    const previous = this.#entries.get(id);
    const raw = text.slice(0, DISPLAY_LIMIT);
    if ((!previous && this.#entries.size >= ENTRY_LIMIT) || raw === previous?.text) return;
    const entry = { id, kind, text: raw };
    this.#entries.set(id, entry);
    const display = raw.replace(/[\uD800-\uDBFF]$/u, '');
    if (!display.trim()) return;
    this.#pending.set(id, { ...entry, text: display });
    this.#timer ??= setTimeout(() => this.flush(), 80);
  }

  public flush(): void {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    if (this.#pending.size === 0) return;
    const entries = [...this.#pending.values()];
    this.#pending.clear();
    this.emit(entries);
  }
}
