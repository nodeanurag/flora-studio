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

export function createLetterOverlay({ rootEl, spec, isGiftMode, onLetterMutate, onToggleOpen, onExportPoster, onToast }) {
  let isOpen = false;
  let isComposer = false;
  let unlocked = false;
  let dockWasOpen = false;
  let unboxTimers = [];
  let unboxing = false;
  let pendingRefresh = false;

  const envWrap = document.createElement('div');
  envWrap.className = 'env-stage-trigger';
  envWrap.setAttribute('data-ui', '');

  const modal = document.createElement('div');
  modal.className = 'letter-modal';
  modal.tabIndex = -1;
  modal.setAttribute('data-ui', '');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', 'Keepsake letter');

  const petalsLayer = document.createElement('div');
  petalsLayer.className = 'letter-petals';

  rootEl.append(petalsLayer, envWrap, modal);

  function spawnPressedPetals() {
    if (reducedMotion()) return;
    petalsLayer.innerHTML = '';
    const cols = spec.slots.slice(0, 5).map(s => [s.primary, s.rim]).flat();
    const narrow = window.innerWidth < 720;
    for (let i = 0; i < 14; i++) {
      const sp = document.createElement('span');
      sp.className = 'pressed-petal';
      sp.style.left = narrow ? `${8 + Math.random() * 84}vw` : `${52 + Math.random() * 44}vw`;
      sp.style.background = cols[i % cols.length] || '#f6a8c0';
      sp.style.animationDelay = `${(Math.random() * 0.55).toFixed(2)}s`;
      sp.style.setProperty('--drift', `${((Math.random() - 0.5) * 90).toFixed(0)}px`);
      petalsLayer.append(sp);
      setTimeout(() => sp.remove(), 4200);
    }
  }

  function renderTrigger() {
    const lt = spec.letter || createDefaultLetter();
    const shouldShow = hasAttachedLetter(spec) && !isOpen;
    envWrap.style.display = shouldShow ? 'flex' : 'none';
    if (!shouldShow) return;

    const env = ENVELOPE_STOCKS[lt.envelope] || ENVELOPE_STOCKS.kraft;
    const tpl = resolveTemplate(lt.template);
    const isLocked = !!lt.lockHash && !unlocked && !isComposer;
    const name = recipientName(lt);

    envWrap.replaceChildren();
    const lockPanel = document.createElement('div');
    lockPanel.className = 'lock-popover';
    lockPanel.hidden = true;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `mini-envelope${isLocked ? ' is-locked' : ''}`;
    btn.setAttribute('aria-label', isLocked ? 'Unseal the letter' : 'Open the letter');
    applyEnvelopeVars(btn, env);
    btn.innerHTML = `<span class="mini-env-flap"></span><span class="mini-env-seal">${createWaxSealSvg(lt.seal, sealColorFor(lt, tpl), lt.monogram, 'mini-seal-svg')}</span>`;
    const toEl = document.createElement('span');
    toEl.className = 'mini-env-to';
    toEl.textContent = name ? `for ${name}` : 'a letter for you';
    btn.append(toEl);

    const hint = document.createElement('span');
    hint.className = 'env-hint';
    hint.textContent = isLocked ? 'Sealed · answer to open' : (isGiftMode ? 'Tap to open' : 'Read as recipient');

    btn.addEventListener('click', () => {
      if (isLocked) {
        lockPanel.hidden = !lockPanel.hidden;
        if (!lockPanel.hidden) lockPanel.querySelector('input')?.focus();
        return;
      }
      open(false);
    });

    if (isLocked) {
      const qEl = document.createElement('div');
      qEl.className = 'lock-q';
      qEl.textContent = lt.lockQuestion || 'Secret passcode required';
      const row = document.createElement('div');
      row.className = 'lock-row';
      const inp = document.createElement('input');
      inp.type = 'password';
      inp.placeholder = 'Your answer';
      inp.setAttribute('aria-label', 'Answer to unseal the letter');
      const go = document.createElement('button');
      go.type = 'button';
      go.textContent = 'Unseal';
      const tryUnlock = () => {
        if (hashPasscode(inp.value) === lt.lockHash) {
          unlocked = true;
          lockPanel.hidden = true;
          open(false);
        } else {
          inp.value = '';
          inp.classList.add('is-shake');
          setTimeout(() => inp.classList.remove('is-shake'), 360);
          onToast?.('That answer does not match');
        }
      };
      go.addEventListener('click', tryUnlock);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') tryUnlock(); });
      row.append(inp, go);
      lockPanel.append(qEl, row);
      envWrap.append(lockPanel);
    }

    envWrap.append(btn, hint);
  }

  function clearUnbox() {
    unboxTimers.forEach(clearTimeout);
    unboxTimers = [];
    unboxing = false;
  }

  function buildUnbox(lt, tpl) {
    const env = ENVELOPE_STOCKS[lt.envelope] || ENVELOPE_STOCKS.kraft;
    const ub = document.createElement('div');
    ub.className = 'unbox';
    ub.title = 'Click to skip';
    const envEl = document.createElement('div');
    envEl.className = 'unbox-env';
    applyEnvelopeVars(envEl, env);
    envEl.style.setProperty('--paper', tpl.paperHex);
    envEl.innerHTML = `<div class="ub-back"></div><div class="ub-stub"></div><div class="ub-front"><span class="ub-to"></span></div><div class="ub-flap"></div>
      <div class="ub-seal"><span class="ub-seal-half is-left">${createWaxSealSvg(lt.seal, sealColorFor(lt, tpl), lt.monogram, 'ub-seal-svg')}</span><span class="ub-seal-half is-right">${createWaxSealSvg(lt.seal, sealColorFor(lt, tpl), lt.monogram, 'ub-seal-svg')}</span></div>`;
    const name = recipientName(lt);
    envEl.querySelector('.ub-to').textContent = name ? `for ${name}` : '';
    ub.append(envEl);
    return ub;
  }

  function renderModal(playUnbox = false) {
    clearUnbox();
    modal.classList.toggle('is-open', isOpen);
    document.body.classList.toggle('letter-open', isOpen);
    renderTrigger();
    if (!isOpen) {
      modal.replaceChildren();
      return;
    }

    const lt = spec.letter || createDefaultLetter();
    const tpl = resolveTemplate(lt.template);
    const readOnly = isGiftMode || !isComposer;

    modal.replaceChildren();
    const inner = document.createElement('div');
    inner.className = 'letter-modal-inner';

    const floatBar = document.createElement('div');
    floatBar.className = 'letter-float-actions';

    if (!isGiftMode) {
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'pill-btn letter-edit-btn';
      editBtn.textContent = readOnly ? 'Edit on page' : 'Preview';
      editBtn.addEventListener('click', () => {
        isComposer = !isComposer;
        renderModal(false);
      });
      floatBar.append(editBtn);
    }

    if (onExportPoster) {
      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'letter-icon-btn';
      dlBtn.setAttribute('aria-label', 'Save poster');
      dlBtn.title = 'Save poster';
      dlBtn.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v9.5m0 0-3.5-3.5M10 12.5l3.5-3.5M4 14.5v1.2A1.3 1.3 0 0 0 5.3 17h9.4a1.3 1.3 0 0 0 1.3-1.3v-1.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      dlBtn.addEventListener('click', onExportPoster);
      floatBar.append(dlBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'letter-icon-btn is-close';
    closeBtn.setAttribute('aria-label', isGiftMode ? 'Close letter' : 'Done');
    closeBtn.title = isGiftMode ? 'Close letter' : 'Done';
    closeBtn.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 5.5l9 9m0-9-9 9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
    closeBtn.addEventListener('click', close);
    floatBar.append(closeBtn);

    const stage = document.createElement('div');
    stage.className = 'letter-stage';
    const cardHost = document.createElement('div');
    cardHost.className = 'letter-card-host';
    renderLetterSheetDOM(cardHost, {
      letter: lt,
      readOnly,
      onEdit: (field, val) => {
        lt[field] = val;
        if (!lt.enabled && (lt.body || lt.to || lt.from)) lt.enabled = true;
        onLetterMutate?.(field, val);
      },
    });
    stage.append(cardHost);
    inner.append(floatBar, stage);
    modal.append(inner);

    if (playUnbox && !reducedMotion()) {
      cardHost.classList.add('is-prereveal');
      const ub = buildUnbox(lt, tpl);
      stage.append(ub);
      unboxing = true;
      requestAnimationFrame(() => requestAnimationFrame(() => ub.classList.add('is-playing')));
      const reveal = () => cardHost.classList.remove('is-prereveal');
      const finish = () => {
        clearUnbox();
        reveal();
        ub.remove();
        if (pendingRefresh) {
          pendingRefresh = false;
          renderModal(false);
        }
      };
      ub.addEventListener('click', finish);
      unboxTimers.push(
        setTimeout(() => { if (lt.audio) playUnfoldChime(); }, 300),
        setTimeout(spawnPressedPetals, 760),
        setTimeout(reveal, 1700),
        setTimeout(finish, 2450),
      );
    } else {
      inner.classList.add('is-entering');
    }

    if (readOnly) modal.focus({ preventScroll: true });
    else if (!lt.body) setTimeout(() => modal.querySelector('.lt-body')?.focus({ preventScroll: true }), 60);
  }

  function open(composerMode = false) {
    const lt = spec.letter || createDefaultLetter();
    if (!composerMode && lt.lockHash && !unlocked) {
      renderTrigger();
      return;
    }
    if (!isOpen && !isGiftMode && !document.body.classList.contains('mode-gift')) {
      dockWasOpen = document.body.classList.contains('dock-open');
      if (dockWasOpen) {
        document.body.classList.remove('dock-open');
        document.body.classList.add('dock-hidden');
      }
    }
    const wasOpen = isOpen;
    isComposer = composerMode && !isGiftMode;
    if (isComposer && !lt.enabled) lt.enabled = true;
    isOpen = true;
    const playUnbox = !isComposer && !wasOpen;
    if (!isComposer && (!playUnbox || reducedMotion()) && lt.audio) playUnfoldChime();
    renderModal(playUnbox);
    onToggleOpen?.(true);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    pendingRefresh = false;
    renderModal(false);
    if (!isGiftMode && !document.body.classList.contains('mode-gift') && dockWasOpen) {
      document.body.classList.remove('dock-hidden');
      document.body.classList.add('dock-open');
      dockWasOpen = false;
    }
    onToggleOpen?.(false);
  }

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && isOpen) close();
  });

  renderTrigger();

  return {
    open,
    close,
    refresh() {
      if (isOpen) {
        if (unboxing) {
          pendingRefresh = true;
          return;
        }
        const ae = document.activeElement;
        if (ae && modal.contains(ae) && ae.classList?.contains('lt-field')) return;
        renderModal(false);
      } else {
        renderTrigger();
      }
    },
    isOpen: () => isOpen,
  };
}
