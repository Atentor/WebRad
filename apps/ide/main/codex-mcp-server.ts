import { randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import {
  createMcpDispatcher,
  isMcpRequest,
  mcpError,
  type ToolDefinition,
} from '../../mcp-server/protocol';
import { CODEX_CANVAS_TOOL } from './codex-project-mcp';

export const CODEX_MCP_NAME = 'webrad_project';
export const CODEX_MCP_TOKEN_ENV = 'WEBRAD_CODEX_PROJECT_MCP_TOKEN';
const MAX_REQUEST_BYTES = 2 * 1024 * 1024;
const MAX_RESULT_BYTES = 96 * 1024;
const MAX_CANVAS_RESULT_BYTES = 1024 * 1024;

export async function startCodexMcpServer(tools: readonly ToolDefinition[], version: string) {
  const token = randomBytes(32).toString('hex');
  const dispatch = createMcpDispatcher(
    tools,
    { name: CODEX_MCP_NAME, version },
    { allowWrites: false },
  );
  const server = createServer((request, response) => {
    void handle(request, response).catch(() => {
      if (!response.headersSent) response.writeHead(500, { 'Cache-Control': 'no-store' });
      response.end();
    });
  });

  async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    response.setHeader('Cache-Control', 'no-store');
    if (request.headers.host !== host || request.headers.origin !== undefined) {
      response.writeHead(403).end();
      return;
    }
    if (request.url !== '/mcp') {
      response.writeHead(404).end();
      return;
    }
    if (request.headers.authorization !== `Bearer ${token}`) {
      response.writeHead(401).end();
      return;
    }
    if (request.method !== 'POST') {
      response.writeHead(405, { Allow: 'POST' }).end();
      return;
    }
    if (request.headers['content-type']?.split(';')[0]?.trim() !== 'application/json') {
      response.writeHead(415).end();
      return;
    }

    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.length;
      if (size > MAX_REQUEST_BYTES) {
        response.writeHead(413, { Connection: 'close' }).end();
        return;
      }
      chunks.push(bytes);
    }
    let message: unknown;
    try {
      message = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      response.writeHead(400, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(mcpError(null, -32700, 'Parse error.')));
      return;
    }
    if (!isMcpRequest(message)) {
      response.writeHead(400, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(mcpError(null, -32600, 'Invalid request.')));
      return;
    }
    const result = await dispatch(message);
    if (result === undefined) {
      response.writeHead(202).end();
      return;
    }
    const output = JSON.stringify(result);
    const canvasResult =
      message.method === 'tools/call' &&
      typeof message.params === 'object' &&
      message.params !== null &&
      'name' in message.params &&
      message.params.name === CODEX_CANVAS_TOOL;
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(
      Buffer.byteLength(output) <= (canvasResult ? MAX_CANVAS_RESULT_BYTES : MAX_RESULT_BYTES)
        ? output
        : JSON.stringify(
            mcpError(message.id ?? null, -32603, 'Result too large. Request a narrower selection.'),
          ),
    );
  }

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });
  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    throw new Error('Could not start the WebRAD project MCP server.');
  }
  const host = `127.0.0.1:${address.port}`;
  return {
    url: `http://${host}/mcp`,
    token,
    close: () => {
      server.close();
      server.closeAllConnections();
    },
  };
}
