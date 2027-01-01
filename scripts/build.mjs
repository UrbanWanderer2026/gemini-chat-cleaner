import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const rootDir = resolve(process.cwd());
const distDir = resolve(rootDir, 'dist');
const publicDir = resolve(rootDir, 'public');

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

const entries = [
  { in: resolve(rootDir, 'src/content/index.ts'), out: resolve(distDir, 'content.js') },
  { in: resolve(rootDir, 'src/bridge/mainWorld.ts'), out: resolve(distDir, 'mainWorld.js') },
  { in: resolve(rootDir, 'src/background/serviceWorker.ts'), out: resolve(distDir, 'serviceWorker.js') },
];

await Promise.all(
  entries.map((entry) =>
    build({
      entryPoints: [entry.in],
      outfile: entry.out,
      bundle: true,
      format: 'iife',
      platform: 'browser',
      target: ['chrome114', 'edge114'],
      minify: false,
      sourcemap: false,
      legalComments: 'none',
    }),
  ),
);

cpSync(publicDir, distDir, { recursive: true });

console.log('[build] Built standalone IIFE bundles and copied public/ -> dist/');
