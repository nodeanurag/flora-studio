import { ENVELOPE_STOCKS, WAX_SEALS, createDefaultLetter, hashPasscode } from '../core/spec.js';
import { createWaxSealSvg, renderLetterSheetDOM, resolveTemplate } from './letterTemplates.js';

function playUnfoldChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const len = Math.floor(ctx.sampleRate * 0.16);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.42)) * 0.08;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 1850;
    src.connect(hp);
    hp.connect(ctx.destination);
    src.start();

    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + idx * 0.06;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.028, t0 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.7);
    });
    setTimeout(() => ctx.close?.(), 950);
  } catch {}
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function hasAttachedLetter(spec) {
  const lt = spec?.letter;
  if (!lt) return false;
  return Boolean(lt.enabled || lt.body?.trim() || lt.to?.trim() || lt.from?.trim() || lt.lockHash);
}

function sealColorFor(lt, tpl) {
  return lt.sealColor || tpl.accentHex || WAX_SEALS[lt.seal]?.color || '#8c1722';
}

function applyEnvelopeVars(el, env) {
  el.style.setProperty('--env-bg', env.bg);
  el.style.setProperty('--env-flap', env.flap);
  el.style.setProperty('--env-inner', env.inner);
  el.style.setProperty('--env-border', env.border);
  el.style.setProperty('--env-ink', env.text);
}

function recipientName(lt) {
  return (lt.to || '').trim().replace(/^((dear(est)?|my|hey|hi|to)\s+)+/i, '').replace(/[,:;.!]+$/, '');
}

