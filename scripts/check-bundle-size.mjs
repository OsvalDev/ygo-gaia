import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const MAX_INITIAL_JS_GZIP_BYTES = 200 * 1024;
const distDir = resolve(process.cwd(), 'apps/web/dist');
const manifestPath = resolve(distDir, '.vite/manifest.json');

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const visited = new Set();
const entryFiles = [];

function collectChunk(key) {
  if (visited.has(key)) return;
  visited.add(key);

  const chunk = manifest[key];
  if (!chunk) return;

  if (chunk.file && chunk.file.endsWith('.js')) {
    entryFiles.push(chunk.file);
  }
  if (Array.isArray(chunk.imports)) {
    for (const importedKey of chunk.imports) {
      collectChunk(importedKey);
    }
  }
}

for (const [key, chunk] of Object.entries(manifest)) {
  if (chunk && chunk.isEntry) {
    collectChunk(key);
  }
}

if (entryFiles.length === 0) {
  console.error('Bundle check failed: no entry JS chunks found in', manifestPath);
  process.exit(1);
}

let totalGzipBytes = 0;
console.log('Initial JS entry chunks (budget: 200.00 KB gzip):');
for (const file of entryFiles) {
  const bytes = readFileSync(resolve(distDir, file));
  const gzipBytes = gzipSync(bytes).length;
  totalGzipBytes += gzipBytes;
  console.log(`  - ${file}: ${(gzipBytes / 1024).toFixed(2)} KB gzip`);
}

const totalKb = (totalGzipBytes / 1024).toFixed(2);
console.log(`Total initial JS: ${totalKb} KB gzip (${totalGzipBytes} bytes)`);

if (totalGzipBytes > MAX_INITIAL_JS_GZIP_BYTES) {
  console.error(
    `Bundle budget exceeded: ${totalKb} KB > ${(MAX_INITIAL_JS_GZIP_BYTES / 1024).toFixed(2)} KB gzip`,
  );
  process.exit(1);
}
