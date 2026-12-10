import { createInterface } from 'node:readline';

/** Minimal MCP stdio transport: newline-delimited JSON-RPC 2.0. */

export interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  readonly readOnly: boolean;
  readonly handler: (args: Readonly<Record<string, unknown>>) => Promise<unknown>;
}

interface JsonRpcRequest {
  readonly jsonrpc: '2.0';
  readonly id?: string | number | null;
  readonly method: string;
  readonly params?: unknown;
}

const PROTOCOL_VERSION = '2025-06-18';
const SUPPORTED_VERSIONS = new Set(['2024-11-05', '2025-03-26', '2025-06-18']);

export class ToolInputError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isRequest(value: unknown): value is JsonRpcRequest {
  return isRecord(value) && value.jsonrpc === '2.0' && typeof value.method === 'string';
}

function send(message: unknown): void {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function reply(id: string | number | null | undefined, result: unknown): void {
  if (id !== undefined) send({ jsonrpc: '2.0', id, result });
}

function fail(id: string | number | null | undefined, code: number, message: string): void {
  if (id !== undefined) send({ jsonrpc: '2.0', id, error: { code, message } });
}

function toolResult(value: unknown, isError: boolean): unknown {
  return {
    content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }],
    isError,
  };
}

export function serve(
  tools: readonly ToolDefinition[],
  info: { readonly name: string; readonly version: string },
  options: { readonly allowWrites: boolean },
): void {
  const enabled = tools.filter((tool) => tool.readOnly || options.allowWrites);
  const byName = new Map(enabled.map((tool) => [tool.name, tool]));
  // Requests run one at a time: tools may save a project, and saves must not interleave.
  let queue: Promise<void> = Promise.resolve();

  async function handle(request: JsonRpcRequest): Promise<void> {
    const { id, method } = request;
    switch (method) {
      case 'initialize': {
        const requested = isRecord(request.params) ? request.params.protocolVersion : undefined;
        reply(id, {
          protocolVersion:
            typeof requested === 'string' && SUPPORTED_VERSIONS.has(requested)
              ? requested
              : PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: info,
        });
        return;
      }
      case 'ping':
        reply(id, {});
        return;
      case 'tools/list':
        reply(id, {
          tools: enabled.map(({ name, description, inputSchema, readOnly }) => ({
            name,
            description,
            inputSchema,
            annotations: { readOnlyHint: readOnly },
          })),
        });
        return;
      case 'tools/call': {
        const params = isRecord(request.params) ? request.params : {};
        const tool = typeof params.name === 'string' ? byName.get(params.name) : undefined;
        if (tool === undefined) {
          fail(id, -32602, 'Unknown tool.');
          return;
        }
        const args = isRecord(params.arguments) ? params.arguments : {};
        try {
          reply(id, toolResult(await tool.handler(args), false));
        } catch (error) {
          // Tool failures are results the model can read and correct, not protocol errors.
          const message = error instanceof Error ? error.message : String(error);
          reply(
            id,
            toolResult(error instanceof ToolInputError ? message : `Failed: ${message}`, true),
          );
        }
        return;
      }
      default:
        // Notifications (no id) are ignored; unknown requests are rejected.
        if (id !== undefined) fail(id, -32601, `Method not found: ${method}`);
    }
  }

  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  lines.on('line', (line) => {
    if (line.trim().length === 0) return;
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      fail(null, -32700, 'Parse error');
      return;
    }
    if (!isRequest(message)) return;
    queue = queue.then(() => handle(message)).catch(() => undefined);
  });
  lines.on('close', () => {
    void queue.then(() => process.exit(0));
  });
}
