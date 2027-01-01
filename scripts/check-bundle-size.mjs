import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const files = ['dist/content.js', 'dist/mainWorld.js', 'dist/serviceWorker.js'];
const HARD_LIMIT_BYTES = 120 * 1024;
const WARN_LIMIT_BYTES = 110 * 1024;

let totalBytes = 0;
const detail = [];

for (const relPath of files) {
  const fullPath = resolve(process.cwd(), relPath);
  const bytes = readFileSync(fullPath).byteLength;
  totalBytes += bytes;
  detail.push(`${relPath}=${bytes}`);
}

console.log(`[check-bundle-size] ${detail.join(' ')} total=${totalBytes} bytes`);

if (totalBytes > HARD_LIMIT_BYTES) {
  console.error(
    `[check-bundle-size] FAIL: total ${totalBytes} bytes exceeds hard limit ${HARD_LIMIT_BYTES} bytes.`,
  );
  process.exit(1);
}

if (totalBytes > WARN_LIMIT_BYTES) {
  console.warn(
    `[check-bundle-size] WARN: total ${totalBytes} bytes exceeds target ${WARN_LIMIT_BYTES} bytes.`,
  );
} else {
  console.log('[check-bundle-size] PASS: within target size.');
}
