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

