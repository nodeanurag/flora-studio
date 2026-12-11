// Flora Studio Worker. Static files come from the assets binding; this script handles
// short gift links backed by Cloudflare D1 (+ Turnstile on creation):
//   POST   /api/gift            create a gift -> { id, editToken, expiresAt }
//   GET    /api/gift/:id        read the stored 'g2=...' fragment as text
//   PUT    /api/gift/:id        replace gift contents (Bearer editToken)
//   DELETE /api/gift/:id        delete a gift and any unused photo (Bearer editToken)
//   GET    /api/gift/:id/stats  read open count & timestamps (Bearer editToken)
//   GET    /g/:id               serve the app; main.js loads the gift from /api/gift/:id
//   scheduled()                 daily cleanup of expired gifts and unreferenced photos

const MAX_GIFT_BYTES = 64 * 1024;
const MAX_BODY_BYTES = 72 * 1024;
const MAX_INFLATED_BYTES = 256 * 1024;
const ID_LENGTH = 8;
const ID_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
const ID_RE = /^[A-Za-z0-9_-]{8,12}$/;
const SHORT_PATH_RE = /^\/g\/[A-Za-z0-9_-]{8,12}\/?$/;
const GIFT_RE = /^g2=([A-Za-z0-9_-]+)(?:~([A-Za-z0-9_-]+))?$/;
const EXPIRY_SECONDS = {
  '30d': 30 * 86400,
  '1y': 365 * 86400,
  never: null,
};
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method;

    if (pathname === '/api/gift') {
      if (method !== 'POST') return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST' });
      return createGift(request, env, url);
    }

    const statsMatch = /^\/api\/gift\/([^/]+)\/stats$/.exec(pathname);
    if (statsMatch) {
      if (method !== 'GET' && method !== 'HEAD') {
        return json({ error: 'method_not_allowed' }, 405, { Allow: 'GET, HEAD' });
      }
      return readGiftStats(statsMatch[1], request, env);
    }

    const itemMatch = /^\/api\/gift\/([^/]+)$/.exec(pathname);
    if (itemMatch) {
      const id = itemMatch[1];
      if (method === 'GET' || method === 'HEAD') return readGift(id, env, ctx);
      if (method === 'PUT') return updateGift(id, request, env, url);
      if (method === 'DELETE') return deleteGift(id, request, env, url);
      return json({ error: 'method_not_allowed' }, 405, { Allow: 'GET, HEAD, PUT, DELETE' });
    }

    if (pathname.startsWith('/api/')) return json({ error: 'not_found' }, 404);

    if (SHORT_PATH_RE.test(pathname) && (method === 'GET' || method === 'HEAD')) {
      return serveApp(request, env);
    }

    return env.ASSETS.fetch(request);
  },

  async scheduled(_event, env, ctx) {
    if (!env.DB) return;
    ctx.waitUntil(cleanupExpired(env));
  },
};

function isSameOrigin(request, url) {
  const origin = request.headers.get('Origin');
  return !origin || origin === url.origin;
}

async function readJsonBody(request) {
  const declared = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return { error: 'too_large', status: 413 };
  const bytes = await readLimited(request.body, MAX_BODY_BYTES);
  if (!bytes) return { error: 'too_large', status: 413 };
  try {
    const parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { error: 'invalid_json', status: 400 };
    }
    return { data: parsed };
  } catch {
    return { error: 'invalid_json', status: 400 };
  }
}

function parseExpiry(raw, fallback = '1y') {
  const key = raw === undefined ? fallback : raw;
  if (typeof key !== 'string' || !Object.prototype.hasOwnProperty.call(EXPIRY_SECONDS, key)) {
    return { valid: false, expiresAt: null };
  }
  const delta = EXPIRY_SECONDS[key];
  const now = Math.floor(Date.now() / 1000);
  return { valid: true, expiresAt: delta === null ? null : now + delta };
}

async function verifyTurnstile(token, request, env, expectedHostname) {
  if (!env.TURNSTILE_SECRET) return true;
  if (typeof token !== 'string' || token.length < 1 || token.length > 2048) return false;
  const form = new URLSearchParams();
  form.set('secret', env.TURNSTILE_SECRET);
  form.set('response', token);
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) form.set('remoteip', ip);
  try {
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10_000),
      body: form,
    });
    if (!res.ok) return false;
    const outcome = await res.json();
    if (!outcome?.success) return false;
    if (expectedHostname && outcome.hostname !== expectedHostname) return false;
    if (outcome.action && outcome.action !== 'gift') return false;
    return true;
  } catch {
    return false;
  }
}

async function createGift(request, env, url) {
  if (!isSameOrigin(request, url)) return json({ error: 'forbidden' }, 403);
  if (!env.DB) return json({ error: 'unavailable' }, 503);

  const body = await readJsonBody(request);
  if (body.error) return json({ error: body.error }, body.status);

  const { gift, expiry, turnstile } = body.data;
  if (typeof gift !== 'string') return json({ error: 'invalid_gift' }, 400);
  if (gift.length > MAX_GIFT_BYTES) return json({ error: 'too_large' }, 413);

  const exp = parseExpiry(expiry, '1y');
  if (!exp.valid) return json({ error: 'invalid_expiry' }, 400);

  const inspected = await inspectGift(gift.trim());
  if (!inspected) return json({ error: 'invalid_gift' }, 400);

  const human = await verifyTurnstile(turnstile, request, env, url.hostname);
  if (!human) return json({ error: 'turnstile_failed' }, 403);

  if (env.GIFT_LIMITER) {
    const key = request.headers.get('CF-Connecting-IP') || 'unknown';
    const { success } = await env.GIFT_LIMITER.limit({ key });
    if (!success) return json({ error: 'rate_limited' }, 429, { 'Retry-After': '60' });
  }

  const now = Math.floor(Date.now() / 1000);
  let photoHash = null;
  if (inspected.photo) {
    photoHash = await sha256B64Url(inspected.photo);
    await env.DB.prepare(
      'INSERT OR IGNORE INTO photos (hash, type, data, created_at) VALUES (?, ?, ?, ?)',
    ).bind(photoHash, inspected.photoType, inspected.photo, now).run();
  }

  const editToken = randomToken(24);
  const editHash = await sha256B64Url(editToken);

  for (let attempt = 0; attempt < 4; attempt++) {
    const id = randomId(ID_LENGTH);
    try {
      await env.DB.prepare(
        'INSERT INTO gifts (id, payload, photo_hash, edit_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
      ).bind(id, inspected.payload, photoHash, editHash, now, exp.expiresAt).run();
      return json({ id, editToken, expiresAt: exp.expiresAt }, 201);
    } catch (err) {
      const msg = String(err?.message || err);
      if (/UNIQUE|PRIMARY KEY/i.test(msg) && attempt < 3) continue;
      throw err;
    }
  }
  return json({ error: 'conflict' }, 409);
}

async function readGift(id, env, ctx) {
  if (!ID_RE.test(id)) return json({ error: 'not_found' }, 404);
  if (!env.DB) return json({ error: 'unavailable' }, 503);

  const row = await env.DB.prepare(
    'SELECT g.payload, g.expires_at, p.data AS photo FROM gifts g LEFT JOIN photos p ON p.hash = g.photo_hash WHERE g.id = ?',
  ).bind(id).first();

  const now = Math.floor(Date.now() / 1000);
  if (!row || (row.expires_at !== null && row.expires_at <= now)) {
    return json({ error: 'not_found' }, 404);
  }

  const bump = env.DB.prepare(
    'UPDATE gifts SET opens = opens + 1, first_opened_at = COALESCE(first_opened_at, ?) WHERE id = ?',
  ).bind(now, id).run();
  if (ctx?.waitUntil) ctx.waitUntil(bump);
  else await bump;

  const text = row.photo ? `${row.payload}~${row.photo}` : row.payload;
  return new Response(text, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function bearerToken(request) {
  const auth = request.headers.get('Authorization') || '';
  const m = /^Bearer\s+([A-Za-z0-9_-]{16,128})$/.exec(auth.trim());
  return m ? m[1] : null;
}

async function authorizeRow(id, request, env) {
  const token = bearerToken(request);
  if (!token) return { error: 'unauthorized', status: 401 };

  const row = await env.DB.prepare(
    'SELECT id, photo_hash, edit_hash, created_at, expires_at, opens, first_opened_at FROM gifts WHERE id = ?',
  ).bind(id).first();

  const now = Math.floor(Date.now() / 1000);
  if (!row || (row.expires_at !== null && row.expires_at <= now)) {
    return { error: 'not_found', status: 404 };
  }

  const candidateHash = await sha256B64Url(token);
  if (!constantTimeEqual(candidateHash, row.edit_hash)) {
    return { error: 'forbidden', status: 403 };
  }
  return { row };
}

async function updateGift(id, request, env, url) {
  if (!isSameOrigin(request, url)) return json({ error: 'forbidden' }, 403);
  if (!ID_RE.test(id)) return json({ error: 'not_found' }, 404);
  if (!env.DB) return json({ error: 'unavailable' }, 503);

  const auth = await authorizeRow(id, request, env);
  if (auth.error) return json({ error: auth.error }, auth.status);

  const body = await readJsonBody(request);
  if (body.error) return json({ error: body.error }, body.status);

  const { gift, expiry } = body.data;
  if (typeof gift !== 'string') return json({ error: 'invalid_gift' }, 400);
  if (gift.length > MAX_GIFT_BYTES) return json({ error: 'too_large' }, 413);

  const inspected = await inspectGift(gift.trim());
  if (!inspected) return json({ error: 'invalid_gift' }, 400);

  let nextExpiresAt = auth.row.expires_at;
  if (expiry !== undefined) {
    const exp = parseExpiry(expiry);
    if (!exp.valid) return json({ error: 'invalid_expiry' }, 400);
    nextExpiresAt = exp.expiresAt;
  }

  const now = Math.floor(Date.now() / 1000);
  let newPhotoHash = null;
  if (inspected.photo) {
    newPhotoHash = await sha256B64Url(inspected.photo);
    await env.DB.prepare(
      'INSERT OR IGNORE INTO photos (hash, type, data, created_at) VALUES (?, ?, ?, ?)',
    ).bind(newPhotoHash, inspected.photoType, inspected.photo, now).run();
  }

  await env.DB.prepare(
    'UPDATE gifts SET payload = ?, photo_hash = ?, expires_at = ? WHERE id = ?',
  ).bind(inspected.payload, newPhotoHash, nextExpiresAt, id).run();

  if (auth.row.photo_hash && auth.row.photo_hash !== newPhotoHash) {
    await deleteUnusedPhoto(env.DB, auth.row.photo_hash);
  }

  return json({ id, expiresAt: nextExpiresAt }, 200);
}

async function deleteGift(id, request, env, url) {
  if (!isSameOrigin(request, url)) return json({ error: 'forbidden' }, 403);
  if (!ID_RE.test(id)) return json({ error: 'not_found' }, 404);
  if (!env.DB) return json({ error: 'unavailable' }, 503);

  const auth = await authorizeRow(id, request, env);
  if (auth.error) return json({ error: auth.error }, auth.status);

  await env.DB.prepare('DELETE FROM gifts WHERE id = ?').bind(id).run();
  if (auth.row.photo_hash) {
    await deleteUnusedPhoto(env.DB, auth.row.photo_hash);
  }

  return json({ deleted: true }, 200);
}

async function readGiftStats(id, request, env) {
  if (!ID_RE.test(id)) return json({ error: 'not_found' }, 404);
  if (!env.DB) return json({ error: 'unavailable' }, 503);

  const auth = await authorizeRow(id, request, env);
  if (auth.error) return json({ error: auth.error }, auth.status);

  return json({
    id: auth.row.id,
    opens: auth.row.opens,
    firstOpenedAt: auth.row.first_opened_at,
    createdAt: auth.row.created_at,
    expiresAt: auth.row.expires_at,
  }, 200);
}

async function deleteUnusedPhoto(db, hash) {
  await db.prepare(
    'DELETE FROM photos WHERE hash = ? AND NOT EXISTS (SELECT 1 FROM gifts WHERE photo_hash = ?)',
  ).bind(hash, hash).run();
}

export async function cleanupExpired(env, nowSec = Math.floor(Date.now() / 1000)) {
  if (!env.DB) return 0;
  const del = await env.DB.prepare(
    'DELETE FROM gifts WHERE id IN (SELECT id FROM gifts WHERE expires_at IS NOT NULL AND expires_at <= ? LIMIT 500)',
  ).bind(nowSec).run();
  await env.DB.prepare(
    'DELETE FROM photos WHERE NOT EXISTS (SELECT 1 FROM gifts WHERE gifts.photo_hash = photos.hash)',
  ).run();
  return del?.meta?.changes || 0;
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

/** Validates and parses a '#g2=' gift string (without leading '#'). */
export async function inspectGift(gift) {
  if (typeof gift !== 'string' || gift.length > MAX_GIFT_BYTES) return null;
  const m = GIFT_RE.exec(gift);
  if (!m) return null;
  const [, body, photo] = m;
  let packed;
  try {
    const text = await inflateLimited(fromBase64Url(body), MAX_INFLATED_BYTES);
    if (text === null) return null;
    packed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!Array.isArray(packed) || packed.length < 13 || packed.length > 14) return null;
  const [, , , , , , , fillerBits, slots, fx, , note, letter, photoCode] = packed;
  if (!Array.isArray(slots) || slots.length < 1 || slots.length > 32) return null;
  if (!slots.every(s => typeof s === 'number' || typeof s === 'string' || (Array.isArray(s) && s.length <= 5))) return null;
  if (!Array.isArray(fx) || fx.length % 2 || !Array.isArray(letter) || letter.length % 2) return null;
  if (typeof fillerBits !== 'number' || typeof note !== 'string') return null;
  if (Boolean(photo) !== (photoCode === 'w' || photoCode === 'j')) return null;
  return {
    payload: `g2=${body}`,
    photo: photo || null,
    photoType: photo ? photoCode : null,
  };
}

/** Accepts only what the app's '#g2=' encoder produces: a deflated JSON array of the right shape. */
export async function isWellFormedGift(gift) {
  return Boolean(await inspectGift(gift));
}

function randomId(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) out += ID_CHARS[bytes[i] & 63];
  return out;
}

function randomToken(byteCount) {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

async function sha256B64Url(str) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)));
  return toBase64Url(digest);
}

function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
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
