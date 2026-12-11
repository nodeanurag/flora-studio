// Copies only the files the browser needs into dist/ for Cloudflare Pages (or any static host).
// No dependencies: run with `node scripts/build.mjs` or `npm run build`.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
const COPY = ['index.html', '404.html', 'robots.txt', '_redirects', 'assets', 'src', 'styles'];
const MAX_FILE_BYTES = 25 * 1024 * 1024; // Cloudflare Pages per-file limit

function fail(msg) {
  console.error(`build failed: ${msg}`);
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

for (const entry of COPY) {
  const src = join(root, entry);
  if (!existsSync(src)) fail(`missing ${entry}`);
  cpSync(src, join(out, entry), { recursive: true });
}
cpSync(join(root, 'LICENSE'), join(out, 'LICENSE.txt'));

// The CSP allows the inline import map by hash, so the hash must track index.html.
const html = readFileSync(join(root, 'index.html'), 'utf8');
const importMap = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
if (!importMap) fail('no <script type="importmap"> found in index.html');
const inlineScripts = html.match(/<script(?![^>]*\bsrc=)[^>]*>/g) || [];
if (inlineScripts.length !== 1) fail(`expected exactly one inline script (the import map), found ${inlineScripts.length}`);
const importMapHash = createHash('sha256').update(importMap[1], 'utf8').digest('base64');

const headersTemplate = readFileSync(join(root, '_headers'), 'utf8');
if (!headersTemplate.includes('__IMPORTMAP_SHA256__')) fail('_headers is missing the __IMPORTMAP_SHA256__ placeholder');
writeFileSync(join(out, '_headers'), headersTemplate.replaceAll('__IMPORTMAP_SHA256__', importMapHash));

let files = 0;
let bytes = 0;
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) { walk(p); continue; }
    if (s.size > MAX_FILE_BYTES) fail(`${relative(out, p)} is larger than 25 MiB`);
    files += 1;
    bytes += s.size;
  }
})(out);

console.log(`dist/ ready: ${files} files, ${(bytes / 1024 / 1024).toFixed(2)} MB, import map sha256-${importMapHash}`);
