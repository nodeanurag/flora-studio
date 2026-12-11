import { PRESETS, SPECIES_LIST, STYLES, createSpecFromPreset } from '../core/spec.js';
import { LETTER_TEMPLATES, buildTemplateThumb, createWaxSealSvg, renderLetterSheetDOM, resolveTemplate } from './letterTemplates.js';
import { formatVisitCount, visitCount } from '../core/visits.js';
import { mountStickers, stickerField, stickerImg } from './stickers.js';

const X_LOGO_SVG = `<svg class="x-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`;

const GITHUB_LOGO_SVG = `<svg class="gh-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.56-.29-5.25-1.28-5.25-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.4-5.27 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z"/></svg>`;

const BMC_URL = 'https://buymeacoffee.com/anurag.dev';
const X_URL = 'https://x.com/anuragdotdev';
const GITHUB_URL = 'https://github.com/nodeanurag/flora-studio';

const BMC_LOGO_SVG = `<svg class="bmc-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.2 2.8h11.6c.5 0 .9.3 1 .8l.4 1.6H4.8l.4-1.6c.1-.5.5-.8 1-.8z"/><rect x="3.6" y="5.2" width="16.8" height="2.6" rx="1.1" fill="currentColor"/><path d="M6.4 11.2h11.2l-.7 5.2H7.1z" fill="#ffdd00"/><path d="M5.6 9.2h12.8l-1.5 10.4a1.8 1.8 0 0 1-1.8 1.6H8.9a1.8 1.8 0 0 1-1.8-1.6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`;

export const BRAND_MARK_SVG = `<svg class="brand-mark" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 22V11"/><path d="M12 15c-3.2 0-5-1.8-5.4-4.6 3 .1 4.9 1.7 5.4 4.6z"/><path d="M12 13c3.2 0 5-1.8 5.4-4.6-3 .1-4.9 1.7-5.4 4.6z"/></g><g fill="currentColor"><circle cx="12" cy="6" r="2.2"/><circle cx="9.2" cy="4.4" r="1.6" opacity=".7"/><circle cx="14.8" cy="4.4" r="1.6" opacity=".7"/></g></svg>`;

const PLATE_ART = {
  'point-line': `<div class="plate-dots" aria-hidden="true">${Array.from({ length: 34 }, (_, i) => {
    const a = i * 2.39996, r = 8 + Math.sqrt(i) * 11;
    return `<i style="left:${50 + Math.cos(a) * r}%;top:${50 + Math.sin(a) * r * 0.9}%;--d:${(i % 7) * 0.3}s"></i>`;
  }).join('')}</div>`,
  cyanotype: `<svg viewBox="0 0 180 120" class="plate-botanical-svg" aria-hidden="true"><g fill="none" stroke="rgba(232,244,255,0.85)" stroke-width="1.35" stroke-linecap="round"><path d="M90 116 C90 84 86 60 90 28"/><path d="M90 56 C74 38 52 30 36 36 C50 50 70 56 90 56 Z" fill="rgba(232,244,255,0.14)"/><path d="M90 56 C106 38 128 30 144 36 C130 50 110 56 90 56 Z" fill="rgba(232,244,255,0.14)"/><path d="M90 50 C76 24 68 14 90 8 C112 14 104 24 90 50 Z" fill="rgba(232,244,255,0.2)"/><path d="M90 80 C70 72 54 76 46 88 C62 90 78 86 90 80 Z"/><path d="M90 82 C110 74 126 78 134 90 C118 92 102 88 90 82 Z"/></g></svg>`,
  riso: `<div class="riso-circles" aria-hidden="true"><span class="riso-a"></span><span class="riso-b"></span></div>`,
};

const SAMPLE_LETTERS = [
  { template: 'par-avion', font: 'typewriter', ink: '#1b3145', to: 'Hello from afar,', body: 'The market had peonies again today. I thought of you and bought too many.', from: 'x, J' },
  { template: 'starlit-midnight', font: 'calligraphy', ink: '#f4ead6', to: 'Dearest,', body: 'Every star tonight looks like one of these petals. Happy anniversary.', from: 'Yours, always' },
  { template: 'burgundy-cherries', font: 'script', ink: '#2c1d18', to: 'My favorite person,', body: 'No big occasion. I just wanted you to have flowers that never wilt, and a note to keep.', from: 'With love, A' },
];

const THUMB_IDS = ['burgundy-cherries', 'sakura-pearl', 'white-lily-news', 'prussian-cyanotype', 'favorite-postcard', 'par-avion', 'oxblood-gingham', 'matcha-wax'];
const THUMB_TILT = [[-4, 6], [2.5, -2], [-2, 4], [3.5, -4], [-3, 2], [2, 6], [-1.5, -3], [4, 3]];

const HERO_STICKERS = [
  // name, x%, y%, size, rotation, flags, mobile x%, mobile y%
  ['lily', 92, 22, 96, -12, '', 86, 58],
  ['sparkle', 52, 18, 56, 10, 'd'],
  ['tulip', 89, 76, 84, 14, '', 12, 90],
  ['seal', 50, 84, 64, -8, 'd'],
  ['ribbon', 74, 12, 74, 8, 'd'],
  ['rose', 97, 50, 70, 6, 'd'],
];

const LETTER_STICKERS = [
  ['seal', 4, 12, 70, -10, 'd'],
  ['ribbon', 94, 8, 74, 12, '', 90, 3],
  ['sparkle', 49, 6, 48, -6, 'd'],
];

const CTA_STICKERS = [
  ['lily', 7, 24, 92, -14, '', 8, 10],
  ['envelope', 90, 22, 96, 10, '', 90, 8],
  ['sparkle', 18, 80, 56, 8, 'd'],
  ['rose', 84, 82, 76, -8, 'd'],
  ['sunflower', 96, 58, 66, 16, 'd'],
  ['tulip', 3, 66, 72, 12, 'd'],
];

const WORDMARK_STICKERS = [
  ['rose', 9, 20, 78, -12, '', 10, 18],
  ['seal', 31, 4, 64, 10, 'd'],
  ['sunflower', 56, 18, 74, -6, 'd'],
  ['ribbon', 78, 2, 70, 14, ''],
  ['lily', 93, 30, 84, -8, '', 92, 30],
];

const SEND_BUBBLES = [
  { cls: 'bubble--in', text: 'A gift for you', meta: 'flora-studio · now' },
  { cls: 'bubble--link', text: '/g/k3Xa9Q2p', meta: 'tap to open' },
  { cls: 'bubble--out', text: 'Open the envelope', meta: 'seen' },
];

/** Renders the landing page into rootEl. The live bouquet canvas sits behind the hero. */
export function mountLandingPage({ rootEl, spec, onSelectPreset, onEnterStudio, onPreviewSampleGift }) {
  if (!rootEl) return;

  visitCount().then(total => {
    const countEl = rootEl.querySelector('[data-visit-count]');
    if (total == null || !countEl) return;
    countEl.querySelector('b').textContent = formatVisitCount(total);
    countEl.hidden = false;
  });

  const HERO_PRESETS = ['mixed-360', 'seoul-frosted', 'moonlight-cascade', 'sunlit-meadow', 'pink-white-lilies'];
  const styleCount = Object.keys(STYLES).length;
  const presetDots = pid => createSpecFromPreset(pid).slots.slice(0, 3).map(s => s.primary);

  rootEl.innerHTML = `
    <header class="landing-nav">
      <div class="landing-wrap nav-inner">
        <a href="#landing-top" class="landing-brand">${BRAND_MARK_SVG}<span>Flora Studio</span></a>
        <nav class="landing-links" aria-label="Sections">
          <a href="#landing-how">How it works</a>
          <a href="#landing-species">Flowers</a>
          <a href="#landing-mediums">Styles</a>
          <a href="#landing-letters">Letters</a>
        </nav>
        <div class="nav-actions">
          <a class="bmc-link bmc-link--nav" href="${BMC_URL}" target="_blank" rel="noopener noreferrer" aria-label="Buy me a coffee (opens in a new tab)" title="buymeacoffee.com/anurag.dev">${BMC_LOGO_SVG}<span>Buy me a coffee</span></a>
          <button type="button" class="landing-btn landing-btn--sm" data-enter-tab="bouquet">Open the studio</button>
        </div>
      </div>
    </header>

    <section id="landing-top" class="landing-hero">
      ${stickerField(HERO_STICKERS, 'sticker-field--hero')}
      <div class="landing-wrap hero-grid">
        <div class="hero-copy">
          <div class="hero-meta">
            <span class="hero-pill hero-pill--count" data-visit-count hidden aria-live="polite"><span class="live-dot" aria-hidden="true"></span><b></b> visits</span>
            <a class="hero-pill hero-pill--x" href="${X_URL}" target="_blank" rel="noopener noreferrer" aria-label="Made by @anuragdotdev on X" title="x.com/anuragdotdev">${X_LOGO_SVG}<span>made by @anuragdotdev</span></a>
          </div>
          <span class="landing-kicker">A florist in your browser</span>
          <h1 class="landing-h1">Bouquets <span class="h1-keep">that${stickerImg('sparkle', 'h1-sticker h1-sticker--b')}</span> <em>never ${stickerImg('tulip', 'h1-sticker h1-sticker--a')} wilt.</em></h1>
          <p class="landing-lead">Arrange a 360&deg; bouquet from nine sculpted flowers, write a letter on stationery that feels like paper, and send both as a single link.</p>
          <div class="hero-actions">
            <button type="button" class="landing-btn" data-enter-tab="bouquet">Start arranging</button>
            <button type="button" class="landing-btn landing-btn--ghost" data-preview-gift>See what they receive</button>
          </div>
          <div class="hero-recipes">
            <span class="hero-recipes-lbl">Try a recipe</span>
            <div class="preset-switcher" role="group" aria-label="Change the bouquet shown"></div>
          </div>
          <p class="landing-micro"><span>Free</span><span>No sign-in</span><span>Works on your phone</span></p>
        </div>
      </div>
      <div class="hero-orbit-hint" aria-hidden="true"><span class="orbit-ring"></span>Drag the bouquet to turn it</div>
      <a class="hero-scroll" href="#landing-how" aria-label="Scroll to how it works"><span></span></a>
    </section>

    <section id="landing-how" class="landing-band landing-band--ink">
      <div class="landing-wrap">
        <div class="section-head section-head--center">
          <span class="landing-kicker">How it works</span>
          <h2 class="landing-h2">Three small steps, <em>one keepsake.</em></h2>
        </div>
        <div class="bento">
          <article class="bento-card bento--wine bento--arrange">
            <div class="bento-copy">
              <span class="bento-num">01</span>
              <h3>Arrange</h3>
              <p>Pick flowers, colours, a wrap and a ribbon. Turn it around and every side looks finished.</p>
              <button type="button" class="text-action" data-enter-tab="bouquet">Start arranging &rarr;</button>
            </div>
            <div class="bento-mock mock-recipes" aria-hidden="true">
              ${PRESETS.map((p, i) => `<span class="mock-chip" style="--i:${i}"><span class="preset-pill-dots">${presetDots(p.id).map(c => `<span style="background:${c}"></span>`).join('')}</span>${p.name}</span>`).join('')}
            </div>
            ${stickerImg('rose', 'bento-sticker bento-sticker--arrange')}
          </article>

          <article class="bento-card bento--plum bento--write">
            <div class="bento-copy">
              <span class="bento-num">02</span>
              <h3>Write</h3>
              <p>Choose one of ${LETTER_TEMPLATES.length} stationery sheets and type straight onto the page, in handwriting or type.</p>
              <button type="button" class="text-action" data-enter-tab="letter">Write a letter &rarr;</button>
            </div>
            <div class="bento-mock mock-letter" aria-hidden="true">
              <div class="mock-sheet">
                <span class="ml-to">My favorite person,</span>
                <span class="ml-body">No big occasion. I just wanted you to have flowers that never wilt, and a note to keep.</span>
                <span class="ml-from">With love, A</span>
                ${stickerImg('seal', 'ml-seal')}
              </div>
            </div>
          </article>

          <article class="bento-card bento--sage bento--send">
            <div class="bento-copy">
              <span class="bento-num">03</span>
              <h3>Send</h3>
              <p>Copy one short link. They open a wax-sealed envelope and read your letter beside the bouquet.</p>
            </div>
            <div class="bento-mock mock-bubbles" aria-hidden="true">
              ${SEND_BUBBLES.map((b, i) => `<span class="bubble ${b.cls}" style="--i:${i}"><b>${b.text}</b><small>${b.meta}</small></span>`).join('')}
            </div>
          </article>

          <article class="bento-card bento--ink2 bento--styles">
            <div class="bento-copy">
              <span class="bento-num">+</span>
              <h3>${styleCount} styles</h3>
              <p>Light, velvet, pixels, ink, cyanotype and more. Your arrangement stays put.</p>
            </div>
            <div class="bento-mock mock-swatches" role="list" aria-label="Open the studio in a style"></div>
          </article>
        </div>
      </div>
    </section>

    <section id="landing-species" class="landing-band landing-band--slate">
      <div class="landing-wrap species-grid">
        <div class="species-intro">
          <span class="landing-kicker">The flowers</span>
          <h2 class="landing-h2">Nine species, <em>sculpted</em> petal by petal.</h2>
          <p class="landing-copy">Each bloom is built from smooth curves, so petals catch the light from any angle and the back of the bouquet is as full as the front.</p>
          <div class="spec-bar">
            <div class="spec-item"><span class="spec-num">${String(SPECIES_LIST.length).padStart(2, '0')}</span><span class="spec-lbl">Species</span></div>
            <div class="spec-item"><span class="spec-num">07</span><span class="spec-lbl">Wraps &amp; vases</span></div>
            <div class="spec-item"><span class="spec-num">${styleCount}</span><span class="spec-lbl">Art styles</span></div>
            <div class="spec-item"><span class="spec-num">${LETTER_TEMPLATES.length}</span><span class="spec-lbl">Letter sheets</span></div>
          </div>
        </div>
        <ol class="herbarium" aria-label="Flower species"></ol>
      </div>
    </section>

    <section id="landing-mediums" class="landing-band landing-band--obsidian">
      <div class="landing-wrap">
        <div class="section-head section-head--split">
          <div>
            <span class="landing-kicker">One bouquet, ${styleCount} styles</span>
            <h2 class="landing-h2">Same flowers. <em>A different medium</em> every time.</h2>
          </div>
          <p class="landing-copy">Switch between glowing light, velvet petals, cyanotype prints and risograph ink. Your arrangement and colours stay exactly where you left them.</p>
        </div>
        <div class="medium-fan">
          <article class="medium-card fan-0">
            ${stickerImg('sparkle', 'card-sticker card-sticker--tl')}
            <div class="medium-plate plate--pointline">${PLATE_ART['point-line']}<span class="plate-code">Light &middot; points + filaments</span></div>
            <div class="medium-body">
              <h3>Point-line &amp; velvet</h3>
              <p>Thousands of glowing points with fine edge filaments, or solid petals with a soft velvet sheen.</p>
              <div class="medium-links">
                <button type="button" class="text-action" data-enter-style="point-line">Point-line &rarr;</button>
                <button type="button" class="text-action" data-enter-style="velvet-3d">Velvet 3D &rarr;</button>
              </div>
            </div>
          </article>
          <article class="medium-card fan-1">
            ${stickerImg('lily', 'card-sticker card-sticker--tr')}
            <div class="medium-plate plate--cyanotype">${PLATE_ART.cyanotype}<span class="plate-code plate-code--light">Lilium orientalis &middot; plate IV</span></div>
            <div class="medium-body">
              <h3>Cyanotype &amp; pressed</h3>
              <p>Prussian-blue sun prints and pressed herbarium specimens on cotton rag paper.</p>
              <div class="medium-links">
                <button type="button" class="text-action" data-enter-style="cyanotype">Cyanotype &rarr;</button>
                <button type="button" class="text-action" data-enter-style="pressed">Pressed folio &rarr;</button>
              </div>
            </div>
          </article>
          <article class="medium-card fan-2">
            ${stickerImg('sunflower', 'card-sticker card-sticker--br')}
            <div class="medium-plate plate--riso">${PLATE_ART.riso}<span class="plate-code plate-code--dark">Spot ink &middot; coral / cobalt</span></div>
            <div class="medium-body">
              <h3>Risograph &amp; ASCII</h3>
              <p>Two-colour halftone prints with a little misregistration, or a drifting sky made of type.</p>
              <div class="medium-links">
                <button type="button" class="text-action" data-enter-style="riso">Risograph &rarr;</button>
                <button type="button" class="text-action" data-enter-style="ascii">Sky ASCII &rarr;</button>
              </div>
            </div>
          </article>
        </div>
        <div class="style-chips" role="list" aria-label="All styles"></div>
      </div>
    </section>

    <section id="landing-letters" class="landing-band landing-band--cream">
      ${stickerField(LETTER_STICKERS, 'sticker-field--letters')}
      <div class="landing-wrap letters-grid">
        <div class="letters-visual">
          <div class="letter-fan" aria-hidden="true"></div>
          <div class="fan-envelope" aria-hidden="true">
            <span class="fan-env-flap"></span>
            <span class="fan-env-seal">${createWaxSealSvg('rose', '#8c1722', 'A & S', 'env-prev-svg')}</span>
            <span class="fan-env-to">for you</span>
          </div>
        </div>
        <div class="letters-copy">
          <span class="landing-kicker kicker--dark">The letter</span>
          <h2 class="landing-h2 h2--dark">Write it on paper they can <em>almost touch.</em></h2>
          <p class="landing-copy copy--dark">Torn newsprint, gingham scraps, airmail borders, pressed lilies. Pick a sheet, choose a handwriting and ink, and type right onto the page. Ink colours that would be hard to read are switched off for you.</p>
          <p class="landing-copy copy--dark">Seal it with a wax monogram, or lock it behind a question only they can answer.</p>
          <div class="hero-actions">
            <button type="button" class="landing-btn landing-btn--ink" data-enter-tab="letter">Write a letter</button>
            <button type="button" class="landing-btn landing-btn--ghost-dark" data-preview-gift>Open a sample</button>
          </div>
        </div>
      </div>
      <div class="landing-wrap">
        <div class="thumb-strip" role="list" aria-label="Stationery sheets"></div>
      </div>
    </section>

    <section class="landing-cta-band" aria-labelledby="landing-cta-title">
      <div class="landing-wrap">
        <div class="cta-block">
          ${stickerField(CTA_STICKERS, 'sticker-field--cta')}
          <span class="landing-kicker">Ready when you are</span>
          <h2 id="landing-cta-title" class="cta-h2">Send someone flowers <em>today.</em></h2>
          <p class="cta-lead">Free, no sign-in, and the whole gift fits in one short link.</p>
          <div class="hero-actions hero-actions--center">
            <button type="button" class="landing-btn" data-enter-tab="bouquet">Open Flora Studio</button>
            <button type="button" class="landing-btn landing-btn--ghost" data-preview-gift>Preview a gift</button>
          </div>
        </div>
      </div>
    </section>

    <footer id="landing-footer" class="landing-footer">
      <div class="landing-wrap footer-grid">
        <div class="footer-about">
          <a href="#landing-top" class="landing-brand">${BRAND_MARK_SVG}<span>Flora Studio</span></a>
          <p>Bouquets that never wilt and letters that feel like paper, made in your browser.</p>
        </div>
        <nav class="footer-col" aria-label="Studio">
          <h3>Studio</h3>
          <ul>
            <li><button type="button" data-enter-tab="bouquet">Arrange a bouquet</button></li>
            <li><button type="button" data-enter-tab="flowers">Pick flowers</button></li>
            <li><button type="button" data-enter-tab="cover">Wraps &amp; vases</button></li>
            <li><button type="button" data-enter-tab="style">Art styles</button></li>
          </ul>
        </nav>
        <nav class="footer-col" aria-label="Make">
          <h3>Make</h3>
          <ul>
            <li><button type="button" data-enter-tab="letter">Write a letter</button></li>
            <li><button type="button" data-preview-gift>Preview a gift</button></li>
            <li><a href="#landing-how">How it works</a></li>
            <li><a href="#landing-letters">Stationery</a></li>
          </ul>
        </nav>
        <nav class="footer-col" aria-label="Connect">
          <h3>Connect</h3>
          <ul>
            <li><a class="footer-ext" href="${BMC_URL}" target="_blank" rel="noopener noreferrer" aria-label="Buy me a coffee (opens in a new tab)">${BMC_LOGO_SVG}<span>Buy me a coffee</span></a></li>
            <li><a class="footer-ext" href="${X_URL}" target="_blank" rel="noopener noreferrer" aria-label="X profile @anuragdotdev (opens in a new tab)">${X_LOGO_SVG}<span>@anuragdotdev</span></a></li>
            <li><a class="footer-ext" href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer" aria-label="Source code on GitHub (opens in a new tab)">${GITHUB_LOGO_SVG}<span>GitHub</span></a></li>
          </ul>
        </nav>
      </div>
      <div class="landing-wrap footer-bottom">
        <span>&copy; 2026 Anurag Jha &middot; MIT licensed</span>
        <span>Free &middot; no sign-in &middot; works on your phone</span>
      </div>
      <div class="footer-wordmark-wrap">
        ${stickerField(WORDMARK_STICKERS, 'sticker-field--wordmark')}
        <div class="footer-wordmark" aria-hidden="true">Flora Studio</div>
      </div>
    </footer>
  `;

  const switcherEl = rootEl.querySelector('.preset-switcher');
  HERO_PRESETS.forEach(pid => {
    const p = PRESETS.find(pr => pr.id === pid);
    if (!p) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `preset-pill${spec.preset === pid ? ' is-active' : ''}`;
    btn.setAttribute('aria-pressed', String(spec.preset === pid));
    const dots = document.createElement('span');
    dots.className = 'preset-pill-dots';
    presetDots(pid).forEach(c => {
      const d = document.createElement('span');
      d.style.background = c;
      dots.append(d);
    });
    btn.append(dots, document.createTextNode(p.name));
    btn.addEventListener('click', () => {
      switcherEl.querySelectorAll('.preset-pill').forEach(x => { x.classList.remove('is-active'); x.setAttribute('aria-pressed', 'false'); });
      btn.classList.add('is-active');
      btn.setAttribute('aria-pressed', 'true');
      onSelectPreset?.(pid);
    });
    switcherEl.append(btn);
  });

  const herbEl = rootEl.querySelector('.herbarium');
  const SPECIES_TINTS = { lily: '#e85a7c', peony: '#f29bb5', rose: '#b3123c', iris: '#5b3fc4', dahlia: '#f2742a', anemone: '#f3eff8', orchid: '#d76fd0', tulip: '#ef4b5d', sunflower: '#f5c022' };
  SPECIES_LIST.forEach((sp, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'herb-row';
    b.dataset.enterTab = 'flowers';
    b.innerHTML = `<span class="herb-num">${String(i + 1).padStart(2, '0')}</span><span class="herb-dot" style="--c:${SPECIES_TINTS[sp.id] || '#f3c6d4'}"></span><span class="herb-name"></span><em class="herb-latin"></em><span class="herb-go" aria-hidden="true">&rarr;</span>`;
    b.querySelector('.herb-name').textContent = sp.name;
    b.querySelector('.herb-latin').textContent = sp.latin;
    b.setAttribute('aria-label', `${sp.name}, open the flowers tab`);
    li.append(b);
    herbEl.append(li);
  });

  const swatchesEl = rootEl.querySelector('.mock-swatches');
  const chipsEl = rootEl.querySelector('.style-chips');
  Object.values(STYLES).forEach(st => {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = `style-swatch sw--${st.id}`;
    sw.setAttribute('role', 'listitem');
    sw.dataset.enterStyle = st.id;
    sw.title = st.name;
    sw.setAttribute('aria-label', `Open the studio in ${st.name}`);
    swatchesEl.append(sw);

    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'style-chip';
    b.setAttribute('role', 'listitem');
    b.dataset.enterStyle = st.id;
    b.textContent = st.name;
    chipsEl.append(b);
  });

  const stripEl = rootEl.querySelector('.thumb-strip');
  THUMB_IDS.map(resolveTemplate).forEach((tpl, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'thumb-card';
    b.setAttribute('role', 'listitem');
    b.title = `Write on ${tpl.name}`;
    const [tilt, lift] = THUMB_TILT[i % THUMB_TILT.length];
    b.style.setProperty('--tr', `${tilt}deg`);
    b.style.setProperty('--ty', `${lift}px`);
    b.innerHTML = `<span class="thumb-art">${buildTemplateThumb(tpl)}</span><span class="thumb-name"></span>`;
    b.querySelector('.thumb-name').textContent = tpl.name;
    b.addEventListener('click', () => {
      if (spec.letter) {
        spec.letter.template = tpl.id;
        spec.letter.enabled = true;
      }
      onEnterStudio?.({ tab: 'letter' });
    });
    stripEl.append(b);
  });

  // The fanned letters are heavy SVG; build them only when the section is near the viewport.
  const fanEl = rootEl.querySelector('.letter-fan');
  const buildFan = () => {
    if (fanEl.childElementCount) return;
    SAMPLE_LETTERS.forEach((lt, i) => {
      const host = document.createElement('div');
      host.className = `fan-card fan-card--${i}`;
      fanEl.append(host);
      renderLetterSheetDOM(host, { letter: { ruling: 'none', ...lt }, readOnly: true });
    });
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { buildFan(); io.disconnect(); }
    }, { rootMargin: '600px 0px' });
    io.observe(fanEl);
  } else {
    buildFan();
  }

  mountMediumFan(rootEl.querySelector('.medium-fan'));
  mountStickers(rootEl);

  rootEl.querySelectorAll('[data-enter-tab]').forEach(btn => {
    btn.addEventListener('click', () => onEnterStudio?.({ tab: btn.dataset.enterTab }));
  });

  rootEl.querySelectorAll('[data-enter-style]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      onEnterStudio?.({ tab: 'style', style: btn.dataset.enterStyle });
    });
  });

  rootEl.querySelectorAll('[data-preview-gift]').forEach(btn => {
    btn.addEventListener('click', () => onPreviewSampleGift?.());
  });

  const hint = rootEl.querySelector('.hero-orbit-hint');
  const hideHint = () => hint?.classList.add('is-gone');
  document.getElementById('stage')?.addEventListener('pointerdown', hideHint, { once: true });
  setTimeout(hideHint, 9000);
}

/** Spreads the stacked style cards as the section scrolls into view (hover spreads them fully). */
function mountMediumFan(fanEl) {
  if (!fanEl) return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  if (reduced?.matches) {
    fanEl.style.setProperty('--fan', '1');
    return;
  }
  let raf = 0;
  const update = () => {
    raf = 0;
    if (!fanEl.isConnected || fanEl.offsetParent === null) return;
    const vh = window.innerHeight || 800;
    const top = fanEl.getBoundingClientRect().top;
    const p = Math.min(1, Math.max(0, (vh * 0.95 - top) / (vh * 0.5)));
    const eased = 1 - (1 - p) ** 3;
    fanEl.style.setProperty('--fan', eased.toFixed(3));
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  update();
}
