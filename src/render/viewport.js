import { clamp, TAU } from '../core/math.js';

export function createViewportController(stageEl, onStateChange) {
  const state = {
    yaw: 0,
    pitch: 0,
    yawTarget: 0,
    pitchTarget: 0,
    velYaw: 0,
    velPitch: 0,
    zoom: 1,
    zoomTarget: 1,
    autoSpin: true,
    paused: false,
    dragging: false,
  };

  const pointers = new Map();
  let lastPinchDist = 0;

  function getPinchDist() {
    const pts = Array.from(pointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  stageEl.addEventListener('pointerdown', e => {
    if (e.target.closest('[data-ui]')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    state.dragging = true;
    state.velYaw = 0;
    state.velPitch = 0;
    if (pointers.size === 2) lastPinchDist = getPinchDist();
    stageEl.classList.add('is-dragging');
    try { stageEl.setPointerCapture(e.pointerId); } catch {}
  });

  stageEl.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size >= 2) {
      const dist = getPinchDist();
      if (lastPinchDist > 0 && dist > 0) {
        state.zoomTarget = clamp(state.zoomTarget * (dist / lastPinchDist), 0.55, 2.6);
      }
      lastPinchDist = dist;
      return;
    }

    const sens = 0.0065;
    state.velYaw = dx * sens;
    state.velPitch = dy * sens;
    state.yawTarget += state.velYaw;
    state.pitchTarget = clamp(state.pitchTarget + state.velPitch, -1.15, 1.15);
  });

  function endPtr(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinchDist = 0;
    if (pointers.size === 0) {
      state.dragging = false;
      stageEl.classList.remove('is-dragging');
    }
    try {
      if (stageEl.hasPointerCapture(e.pointerId)) stageEl.releasePointerCapture(e.pointerId);
    } catch {}
  }

  stageEl.addEventListener('pointerup', endPtr);
  stageEl.addEventListener('pointercancel', endPtr);
  stageEl.addEventListener('dblclick', e => {
    if (!e.target.closest('[data-ui]')) reset();
  });

  stageEl.addEventListener('wheel', e => {
    if (document.body.classList.contains('mode-landing')) return;
    if (e.target.closest('[data-ui]')) return;
    e.preventDefault();
    state.zoomTarget = clamp(state.zoomTarget * Math.exp(-e.deltaY * 0.0011), 0.55, 2.6);
  }, { passive: false });

  return { state };
}
