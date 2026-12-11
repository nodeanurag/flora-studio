// Visit counter backed by Abacus (https://abacus.jasoncameron.dev), a free CORS-enabled counter API.
const ENDPOINT = 'https://abacus.jasoncameron.dev';
const NAMESPACE = 'flora-studio-anuragdotdev';
const KEY = 'visits';
const SESSION_FLAG = 'flora-studio:visit-counted';
const TIMEOUT_MS = 5000;

let pending = null;

// Local development and file previews should read the counter without inflating it.
function isLocalHost() {
  const h = location.hostname;
  return !h || h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h.endsWith('.local');
}

function alreadyCounted() {
  try {
    if (sessionStorage.getItem(SESSION_FLAG)) return true;
    sessionStorage.setItem(SESSION_FLAG, '1');
  } catch {
    // Storage blocked: count anyway, at most once per page load.
  }
  return false;
}

async function request(action) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${ENDPOINT}/${action}/${NAMESPACE}/${KEY}`, {
      signal: ctrl.signal,
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Number.isFinite(data?.value) ? data.value : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Records this visit once per browser session and resolves to the total, or null if unavailable. */
export function visitCount() {
  if (!pending) {
    const action = isLocalHost() || alreadyCounted() ? 'get' : 'hit';
    pending = request(action);
  }
  return pending;
}

export function formatVisitCount(n) {
  return Math.max(0, Math.round(n)).toLocaleString('en-US');
}
