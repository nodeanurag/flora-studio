// Copies only the files the browser needs into dist/ for Cloudflare Workers (or any static host).
// No dependencies: run with `node scripts/build.mjs` or `npm run build`.
//
// Optional: set CF_WEB_ANALYTICS_TOKEN (a Cloudflare Web Analytics site token) as a build variable
// and the beacon script is added to dist/index.html. Without it, no analytics script is included.
//
// Optional: set CF_TURNSTILE_SITE_KEY (a Cloudflare Turnstile site key) as a build variable and it
// replaces the __TURNSTILE_SITE_KEY__ placeholder in dist/src/main.js, so the key ships in dist/
// but never lives in this repository. Without it, Turnstile is skipped and the app copies long links.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
const COPY = ['index.html', '404.html', 'robots.txt', '_redirects', 'assets', 'src', 'styles'];
const MAX_FILE_BYTES = 25 * 1024 * 1024; // Cloudflare static asset per-file limit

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

const analyticsToken = (process.env.CF_WEB_ANALYTICS_TOKEN || '').trim();
if (analyticsToken) {
  if (!/^[A-Za-z0-9]{16,64}$/.test(analyticsToken)) fail('CF_WEB_ANALYTICS_TOKEN does not look like a Web Analytics token');
  const indexOut = join(out, 'index.html');
  const page = readFileSync(indexOut, 'utf8');
  if (!page.includes('</body>')) fail('index.html has no </body> to attach the analytics beacon to');
  // External script only: the CSP allows static.cloudflareinsights.com but no extra inline scripts.
  const beacon = `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${analyticsToken}"}'></script>\n`;
  writeFileSync(indexOut, page.replace('</body>', beacon + '</body>'));
}

const turnstileKey = (process.env.CF_TURNSTILE_SITE_KEY || '').trim();
if (turnstileKey) {
  if (!/^0x[0-9A-Za-z_-]{20,64}$/.test(turnstileKey)) fail('CF_TURNSTILE_SITE_KEY does not look like a Turnstile site key');
  const mainOut = join(out, 'src', 'main.js');
  const mainSrc = readFileSync(mainOut, 'utf8');
  if (!mainSrc.includes('__TURNSTILE_SITE_KEY__')) fail('src/main.js is missing the __TURNSTILE_SITE_KEY__ placeholder');
  writeFileSync(mainOut, mainSrc.replaceAll('__TURNSTILE_SITE_KEY__', turnstileKey));
}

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

console.log(`dist/ ready: ${files} files, ${(bytes / 1024 / 1024).toFixed(2)} MB, import map sha256-${importMapHash}, web analytics ${analyticsToken ? 'on' : 'off (CF_WEB_ANALYTICS_TOKEN not set)'}, turnstile site key ${turnstileKey ? 'on' : 'off (CF_TURNSTILE_SITE_KEY not set)'}`);
