// Decorative, draggable stickers for the landing page. Purely visual: hidden from assistive tech.

const STICKER_DIR = '/assets/stickers/';
export const STICKER_NAMES = ['lily', 'rose', 'tulip', 'sunflower', 'envelope', 'seal', 'ribbon', 'sparkle'];

export function stickerImg(name, className = '') {
  return `<img class="${className}" src="${STICKER_DIR}${name}.svg" alt="" aria-hidden="true" draggable="false" decoding="async">`;
}

/**
 * items: [name, x%, y%, sizePx, rotateDeg, flags?, mobileX%?, mobileY%?]
 * flags: 'd' = desktop only (hidden under 720px).
 */
export function stickerField(items, extraClass = '') {
  const html = items.map(([name, x, y, size, rot, flags = '', mx, my], i) => {
    const vars = [`--x:${x}%`, `--y:${y}%`, `--s:${size}px`, `--r:${rot}deg`, `--fd:${((i * 0.8) % 3).toFixed(1)}s`, `--ft:${5 + (i % 3)}s`];
    if (mx != null) vars.push(`--mx:${mx}%`);
    if (my != null) vars.push(`--my:${my}%`);
    const cls = `sticker${flags.includes('d') ? ' sticker--desk' : ''}`;
    return `<span class="${cls}" style="${vars.join(';')}"><span class="sticker-in">${stickerImg(name)}</span></span>`;
  }).join('');
  return `<div class="sticker-field ${extraClass}" aria-hidden="true">${html}</div>`;
}

function pop(el) {
  const inner = el.querySelector('.sticker-in');
  if (!inner) return;
  inner.classList.remove('is-popping');
  // Restart the animation when the same sticker is clicked again mid-pop.
  void inner.offsetWidth;
  inner.classList.add('is-popping');
  const burst = document.createElement('span');
  burst.className = 'sticker-burst';
  for (let i = 0; i < 8; i++) {
    const dot = document.createElement('i');
    dot.style.setProperty('--a', `${i * 45 + 22}deg`);
    burst.append(dot);
  }
  el.append(burst);
  setTimeout(() => burst.remove(), 700);
}

/** Drag with pointer events; a click without movement pops the sticker. */
export function mountStickers(root) {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let zTop = 10;
  root.querySelectorAll('.sticker').forEach(el => {
    let startX = 0, startY = 0, baseX = 0, baseY = 0, dx = 0, dy = 0;
    let moved = false;
    let pointerId = null;

    el.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      pointerId = e.pointerId;
      el.setPointerCapture?.(pointerId);
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      baseX = dx;
      baseY = dy;
      el.style.zIndex = String(++zTop);
      el.classList.add('is-dragging');
      e.preventDefault();
      e.stopPropagation();
    });

    el.addEventListener('pointermove', e => {
      if (e.pointerId !== pointerId) return;
      const mx = e.clientX - startX;
      const my = e.clientY - startY;
      if (!moved && Math.hypot(mx, my) < 4) return;
      moved = true;
      dx = baseX + mx;
      dy = baseY + my;
      el.style.setProperty('--dx', `${dx}px`);
      el.style.setProperty('--dy', `${dy}px`);
    });

    const end = e => {
      if (e.pointerId !== pointerId) return;
      pointerId = null;
      el.classList.remove('is-dragging');
      if (!moved && e.type === 'pointerup' && !reduced?.matches) pop(el);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  });
}
