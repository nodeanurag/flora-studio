// Flora Studio Worker. Static files come from the assets binding; this script only handles
// short gift links:
//   POST /api/gift      body: a '#g2=' gift fragment without the '#'. Responds { id }.
//   GET  /api/gift/:id  the stored fragment, as text.
//   GET  /g/:id         the app itself; main.js then loads the gift from /api/gift/:id.
// Gifts live in the GIFTS KV namespace with no expiry. Without that binding the API answers
// 503 and the app falls back to copying the long link.

const MAX_BODY_BYTES = 64 * 1024;
const MAX_INFLATED_BYTES = 256 * 1024;
const ID_LENGTH = 8;
const LONG_ID_LENGTH = 12;
const ID_RE = /^[A-Za-z0-9_-]{8,12}$/;
const SHORT_PATH_RE = /^\/g\/[A-Za-z0-9_-]{8,12}\/?$/;
const GIFT_RE = /^g2=([A-Za-z0-9_-]+)(?:~([A-Za-z0-9_-]+))?$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method;

    if (pathname === '/api/gift') {
      if (method !== 'POST') return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST' });
      return createGift(request, env, url);
    }

    const read = /^\/api\/gift\/([^/]+)$/.exec(pathname);
    if (read) {
      if (method !== 'GET' && method !== 'HEAD') return json({ error: 'method_not_allowed' }, 405, { Allow: 'GET, HEAD' });
      return readGift(read[1], env);
    }

    if (pathname.startsWith('/api/')) return json({ error: 'not_found' }, 404);

    if (SHORT_PATH_RE.test(pathname) && (method === 'GET' || method === 'HEAD')) {
      return serveApp(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};

async function createGift(request, env, url) {
  // Other sites may not use this as free storage from their visitors' browsers.
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) return json({ error: 'forbidden' }, 403);
  if (!env.GIFTS) return json({ error: 'unavailable' }, 503);

  const declared = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return json({ error: 'too_large' }, 413);
  const bytes = await readLimited(request.body, MAX_BODY_BYTES);
  if (!bytes) return json({ error: 'too_large' }, 413);

  const gift = new TextDecoder().decode(bytes).trim();
  if (!(await isWellFormedGift(gift))) return json({ error: 'invalid_gift' }, 400);

  // The ID is a hash of the gift, so saving the same gift twice gives the same link.
  let id = await idFor(gift, ID_LENGTH);
  let existing = await env.GIFTS.get(id);
  if (existing !== null && existing !== gift) {
    id = await idFor(gift, LONG_ID_LENGTH);
    existing = await env.GIFTS.get(id);
    if (existing !== null && existing !== gift) return json({ error: 'conflict' }, 409);
  }
  if (existing === gift) return json({ id }, 200);

  if (env.GIFT_LIMITER) {
    const key = request.headers.get('CF-Connecting-IP') || 'unknown';
    const { success } = await env.GIFT_LIMITER.limit({ key });
    if (!success) return json({ error: 'rate_limited' }, 429, { 'Retry-After': '60' });
  }

  await env.GIFTS.put(id, gift);
  return json({ id }, 201);
}

async function readGift(id, env) {
  if (!ID_RE.test(id)) return json({ error: 'not_found' }, 404);
  if (!env.GIFTS) return json({ error: 'unavailable' }, 503);
  const gift = await env.GIFTS.get(id);
  if (gift === null) return json({ error: 'not_found' }, 404);
  return new Response(gift, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      // Content-addressed: an ID never points at different data.
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

async function serveApp(request, env) {
  const res = await env.ASSETS.fetch(new Request(new URL('/', request.url), request));
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'no-cache');
  if (!out.headers.has('X-Content-Type-Options')) out.headers.set('X-Content-Type-Options', 'nosniff');
  if (!out.headers.has('X-Frame-Options')) out.headers.set('X-Frame-Options', 'DENY');
  if (!out.headers.has('Referrer-Policy')) out.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return out;
}

/** Accepts only what the app's '#g2=' encoder produces: a deflated JSON array of the right shape. */
export async function isWellFormedGift(gift) {
  if (typeof gift !== 'string' || gift.length > MAX_BODY_BYTES) return false;
  const m = GIFT_RE.exec(gift);
  if (!m) return false;
  const [, body, photo] = m;
  let packed;
  try {
    const text = await inflateLimited(fromBase64Url(body), MAX_INFLATED_BYTES);
    if (text === null) return false;
    packed = JSON.parse(text);
  } catch {
    return false;
  }
  if (!Array.isArray(packed) || packed.length < 13 || packed.length > 14) return false;
  const [, , , , , , , fillerBits, slots, fx, , note, letter, photoCode] = packed;
  if (!Array.isArray(slots) || slots.length < 1 || slots.length > 32) return false;
  if (!slots.every(s => typeof s === 'number' || typeof s === 'string' || (Array.isArray(s) && s.length <= 5))) return false;
  if (!Array.isArray(fx) || fx.length % 2 || !Array.isArray(letter) || letter.length % 2) return false;
  if (typeof fillerBits !== 'number' || typeof note !== 'string') return false;
  if (Boolean(photo) !== (photoCode === 'w' || photoCode === 'j')) return false;
  return true;
}

async function idFor(gift, length) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(gift)));
  return toBase64Url(digest).slice(0, length);
}

async function readLimited(stream, limit) {
  if (!stream) return new Uint8Array();
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) { out.set(c, offset); offset += c.byteLength; }
  return out;
}

async function inflateLimited(bytes, limit) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const out = await readLimited(stream, limit);
  return out ? new TextDecoder('utf-8', { fatal: true }).decode(out) : null;
}

function fromBase64Url(str) {
  let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  });
}
