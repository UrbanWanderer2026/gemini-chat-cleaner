import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const files = ['dist/content.js', 'dist/mainWorld.js', 'dist/serviceWorker.js'];
const esmTopLevelPattern = /^(?:import(?:\s|['"{*])|export(?:\s|['"{*]))/m;

let failed = false;

for (const relPath of files) {
  const fullPath = resolve(process.cwd(), relPath);
  const content = readFileSync(fullPath, 'utf8');
  if (esmTopLevelPattern.test(content)) {
    console.error(`[check:iife] FAIL: Top-level import/export detected in ${relPath}`);
    failed = true;
  } else {
    console.log(`[check:iife] PASS: ${relPath} (${content.length} bytes, pure IIFE)`);
  }
}

if (failed) {
  process.exit(1);
}
