import path from 'node:path';
import { PROJECT_EXTENSION } from './project-files';

export function projectPathFromArguments(
  args: readonly string[],
  workingDirectory: string,
): string | undefined {
  const argument = args.find(
    (value) => !value.startsWith('-') && path.extname(value).toLowerCase() === PROJECT_EXTENSION,
  );
  return argument === undefined ? undefined : path.resolve(workingDirectory, argument);
}

export class ProjectOpenRequests {
  #nextId = 0;
  #pending: { id: number; filePath: string } | undefined;

  public get pendingId(): number | undefined {
    return this.#pending?.id;
  }

  public request(filePath: string): void {
    this.#pending = { id: ++this.#nextId, filePath };
  }

  public take(id?: number): string | undefined {
    if (this.#pending === undefined || (id !== undefined && id !== this.#pending.id)) return;
    const { filePath } = this.#pending;
    this.#pending = undefined;
    return filePath;
  }
}
