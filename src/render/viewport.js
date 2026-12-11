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

  function reset() {
    state.yawTarget = Math.round(state.yawTarget / TAU) * TAU;
    state.pitchTarget = 0;
    state.zoomTarget = 1;
    state.velYaw = 0;
    state.velPitch = 0;
    onStateChange?.('reset', state);
  }

  function toggleAutoSpin() {
    state.autoSpin = !state.autoSpin;
    onStateChange?.('autoSpin', state);
    return state.autoSpin;
  }

  function togglePaused() {
    state.paused = !state.paused;
    onStateChange?.('paused', state);
    return state.paused;
  }

  function step(dt, t) {
    if (!state.paused && state.autoSpin && !state.dragging) {
      state.yawTarget += 0.18 * dt;
    }
    if (!state.dragging) {
      state.yawTarget += state.velYaw;
      state.pitchTarget = clamp(state.pitchTarget + state.velPitch, -1.15, 1.15);
      state.velYaw *= 0.92;
      state.velPitch *= 0.92;
    }
    state.yaw += (state.yawTarget - state.yaw) * 0.14;
    state.pitch += (state.pitchTarget - state.pitch) * 0.14;
    state.zoom += (state.zoomTarget - state.zoom) * 0.12;

    const ay = state.yaw + (state.autoSpin ? 0 : Math.sin(t * 0.23) * 0.05);
    const ax = state.pitch + Math.sin(t * 0.17 + 1) * 0.025;
    return { ay, ax, zoom: state.zoom };
  }

  return { state, step, reset, toggleAutoSpin, togglePaused };
}
