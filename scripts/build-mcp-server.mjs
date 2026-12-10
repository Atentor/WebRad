import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Native and large dependencies stay external; they resolve from node_modules at run time.
await build({
  entryPoints: [path.join(root, 'apps/mcp-server/main.ts')],
  outfile: path.join(root, 'out/mcp-server/webrad-mcp.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external: ['esbuild', 'sharp', 'typescript', '@tailwindcss/postcss', 'tailwindcss', 'postcss'],
  banner: {
    js: "import { createRequire as __webradCreateRequire } from 'node:module'; const require = __webradCreateRequire(import.meta.url);",
  },
  logLevel: 'info',
});
