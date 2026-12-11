// Client-side photo handling: the picture travels inside the gift link, so it is
// shrunk and re-encoded until it fits a small byte budget.

export const PHOTO_BUDGET_BYTES = 40 * 1024;
const MAX_SIDES = [720, 600, 500, 400, 320];
const QUALITIES = [0.74, 0.62, 0.52, 0.42];
const MIME_CODES = { w: 'image/webp', j: 'image/jpeg' };

async function loadBitmap(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {}
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function toBlob(canvas, type, quality) {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** Downscales and compresses an image file to fit PHOTO_BUDGET_BYTES. */
export async function compressPhoto(file) {
  if (!file || !/^image\//.test(file.type || '')) throw new Error('not-image');
  const src = await loadBitmap(file);
  const sw = src.width || src.naturalWidth;
  const sh = src.height || src.naturalHeight;
  if (!sw || !sh) throw new Error('decode');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  // Safari before 17 silently returns PNG for WebP requests, so fall back to JPEG.
  let type = 'image/webp';
  let best = null;
  for (const side of MAX_SIDES) {
    const k = Math.min(1, side / Math.max(sw, sh));
    canvas.width = Math.max(1, Math.round(sw * k));
    canvas.height = Math.max(1, Math.round(sh * k));
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    for (const q of QUALITIES) {
      let blob = await toBlob(canvas, type, q);
      if (blob && blob.type !== type) {
        type = 'image/jpeg';
        blob = await toBlob(canvas, type, q);
      }
      if (!blob) continue;
      if (!best || blob.size < best.blob.size) best = { blob, w: canvas.width, h: canvas.height };
      if (blob.size <= PHOTO_BUDGET_BYTES) {
        src.close?.();
        return { dataUrl: await blobToDataUrl(blob), bytes: blob.size, w: canvas.width, h: canvas.height };
      }
    }
  }
  src.close?.();
  if (!best) throw new Error('encode');
  return { dataUrl: await blobToDataUrl(best.blob), bytes: best.blob.size, w: best.w, h: best.h };
}

/** Splits a data URL into a short mime code and base64url payload for the gift link. */
export function photoToLinkParts(dataUrl) {
  const m = /^data:(image\/(?:webp|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!m) return null;
  const code = m[1] === 'image/webp' ? 'w' : 'j';
  return { code, b64url: m[2].replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
}

/** Rebuilds a safe data URL from link parts; returns '' for anything unexpected. */
export function photoFromLinkParts(code, b64url) {
  const mime = MIME_CODES[code];
  if (!mime || typeof b64url !== 'string' || !/^[A-Za-z0-9_-]+$/.test(b64url)) return '';
  let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  return `data:${mime};base64,${b64}`;
}

export function isSafePhotoDataUrl(v) {
  return typeof v === 'string' && /^data:image\/(?:webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v);
}

export function photoBytes(dataUrl) {
  const i = (dataUrl || '').indexOf(',');
  return i < 0 ? 0 : Math.floor(((dataUrl.length - i - 1) * 3) / 4);
}
