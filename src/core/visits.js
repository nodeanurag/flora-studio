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

