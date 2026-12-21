import { createInterface } from 'node:readline';

/** Minimal MCP stdio transport: newline-delimited JSON-RPC 2.0. */

export interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  readonly readOnly: boolean;
  readonly handler: (args: Readonly<Record<string, unknown>>) => Promise<unknown>;
}

export interface JsonRpcRequest {
  readonly jsonrpc: '2.0';
  readonly id?: string | number | null;
  readonly method: string;
  readonly params?: unknown;
}

const PROTOCOL_VERSION = '2025-06-18';
const SUPPORTED_VERSIONS = new Set(['2024-11-05', '2025-03-26', '2025-06-18']);

export class ToolInputError extends Error {}

/** An image produced by a tool, accompanied by its capture metadata. */
export class McpImageResult {
  public constructor(
    public readonly data: string,
    public readonly mimeType: 'image/jpeg',
    public readonly description: string,
  ) {}
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isMcpRequest(value: unknown): value is JsonRpcRequest {
  if (!isRecord(value) || value.jsonrpc !== '2.0' || typeof value.method !== 'string') return false;
  const id = value.id;
  return (
    id === undefined ||
    id === null ||
    typeof id === 'string' ||
    (typeof id === 'number' && Number.isFinite(id))
  );
}

function send(message: unknown): void {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function reply(id: string | number | null, result: unknown): unknown {
  return { jsonrpc: '2.0', id, result };
}

export function mcpError(id: string | number | null, code: number, message: string): unknown {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

function toolResult(value: unknown, isError: boolean): unknown {
  if (value instanceof McpImageResult) {
    return {
      content: [
        { type: 'text', text: value.description },
        { type: 'image', data: value.data, mimeType: value.mimeType },
      ],
      isError,
    };
  }
  return {
    content: [
      { type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value ?? null) },
    ],
    isError,
  };
}

export function createMcpDispatcher(
  tools: readonly ToolDefinition[],
  info: { readonly name: string; readonly version: string },
  options: { readonly allowWrites: boolean },
): (request: JsonRpcRequest) => Promise<unknown> {
  const enabled = tools.filter((tool) => tool.readOnly || options.allowWrites);
  const byName = new Map(enabled.map((tool) => [tool.name, tool]));
  return async (request) => {
    const { id, method } = request;
    if (id === undefined) return;
    switch (method) {
      case 'initialize': {
        const requested = isRecord(request.params) ? request.params.protocolVersion : undefined;
        return reply(id, {
          protocolVersion:
            typeof requested === 'string' && SUPPORTED_VERSIONS.has(requested)
              ? requested
              : PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: info,
        });
      }
      case 'ping':
        return reply(id, {});
      case 'tools/list':
        return reply(id, {
          tools: enabled.map(({ name, description, inputSchema, readOnly }) => ({
            name,
            description,
            inputSchema,
            annotations: { readOnlyHint: readOnly },
          })),
        });
      case 'tools/call': {
        const params = request.params;
        if (!isRecord(params) || typeof params.name !== 'string') {
          return mcpError(id, -32602, 'Expected a tool name.');
        }
        const tool = byName.get(params.name);
        if (tool === undefined) {
          return mcpError(id, -32602, 'Unknown tool.');
        }
        const args = params.arguments;
        if (args !== undefined && !isRecord(args)) {
          return mcpError(id, -32602, 'Tool arguments must be an object.');
        }
        try {
          return reply(id, toolResult(await tool.handler(args ?? {}), false));
        } catch (error) {
          // Tool failures are results the model can read and correct, not protocol errors.
          const message = error instanceof Error ? error.message : String(error);
          return reply(
            id,
            toolResult(error instanceof ToolInputError ? message : `Failed: ${message}`, true),
          );
        }
      }
      default:
        return mcpError(id, -32601, `Method not found: ${method}`);
    }
  };
}

export function serve(
  tools: readonly ToolDefinition[],
  info: { readonly name: string; readonly version: string },
  options: { readonly allowWrites: boolean },
): void {
  const dispatch = createMcpDispatcher(tools, info, options);
  // Requests run one at a time: tools may save a project, and saves must not interleave.
  let queue: Promise<void> = Promise.resolve();

  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  lines.on('line', (line) => {
    if (line.trim().length === 0) return;
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      send(mcpError(null, -32700, 'Parse error'));
      return;
    }
    if (!isMcpRequest(message)) {
      send(mcpError(null, -32600, 'Invalid request.'));
      return;
    }
    queue = queue
      .then(async () => {
        const response = await dispatch(message);
        if (response !== undefined) send(response);
      })
      .catch(() => {
        if (message.id !== undefined) send(mcpError(message.id, -32603, 'Internal error.'));
      });
  });
  // Let Node drain queued requests and stdout on EOF.
}
