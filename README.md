# Flora Studio

Build a 3D bouquet in your browser, write a letter to go with it, and send both as a single link.

Flora Studio is a static web app. It uses plain ES modules and a vendored copy of Three.js. There is no build step, no backend, no account, and no database. Everything you make lives in the share link itself. The only outside calls are Google Fonts, an anonymous visit counter, and (once you turn it on) Cloudflare Web Analytics, all described under [Privacy](#privacy). It's set up to deploy on Cloudflare Workers.

Built by [@anuragdotdev](https://x.com/anuragdotdev). If you enjoy it, you can [buy me a coffee](https://buymeacoffee.com/anurag.dev).

![Flora Studio landing page](docs/screenshots/landing.jpg)

## Contents

- [What you can make](#what-you-can-make)
- [Screenshots](#screenshots)
- [How sharing works](#how-sharing-works)
- [Privacy](#privacy)
- [Running locally](#running-locally)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Browser support](#browser-support)
- [Project structure](#project-structure)
- [Deploying](#deploying)
- [Contributing](#contributing)
- [Credits and license](#credits-and-license)

## What you can make

**Flowers.** Nine parametric species: Oriental Lily, Ruffled Peony, Garden Rose, Royal Iris, Dahlia Burst, Pearl Anemone, Moth Orchid, Garden Tulip, and Sunflower. Each one is generated from math, not loaded from a model file. You can change the heart, rim, and center colors and the size of every flower, or edit all of them at once.

**Wraps and vases.** Hand-Tied, Kraft Diamond Pleat, Seoul Frosted Matte, Newsprint Wrap, Organza Veil, Fluted Ceramic Vase, and Stepped Crystal Vase. Add a ribbon (Satin Bow, Organza Bow, Rustic Twine, or none) and pick from six fillers.

**Eleven render styles.**

- 3D and stylized: Point-Line WebGL, Velvet 3D, Pixel Art, Sky ASCII, Ink & Paper, Wireframe, Stained Glass
- Print looks: Pressed Folio, Cyanotype, Risograph, Botanical Plate

**A letter.** 22 stationery templates in 6 categories, 5 handwriting and type styles, optional ruled lines, a city and date postmark, and a wax seal with your own monogram. You can also set a question the recipient must answer before the seal opens. The letter opens beside the bouquet with a soft paper sound, and you can export the bouquet and letter together as a framed poster PNG.

**A photo.** Attach one photo with a short caption. It shows up as a framed print next to the bouquet (tap it to enlarge), as a taped polaroid on the letter, and on the exported poster.

**Drafts.** The studio saves your work in the browser as you go. Close the tab, come back later, and pick up where you left off.

**Visit count.** A small badge at the top of the landing page shows the total number of visits next to a link to [@anuragdotdev](https://x.com/anuragdotdev) on X.

## Screenshots

| Studio | Letter in the studio |
| --- | --- |
| ![Studio editor](docs/screenshots/studio.jpg) | ![Letter editor](docs/screenshots/studio-letter.jpg) |

| What the recipient sees | The opened letter |
| --- | --- |
| ![Recipient gift view](docs/screenshots/gift.jpg) | ![Opened letter](docs/screenshots/letter.jpg) |

<p align="center">
  <img src="docs/screenshots/mobile-gift.jpg" alt="Gift view on a phone" width="300">
</p>

## How sharing works

Click **Copy gift link** in the studio. Flora Studio turns your bouquet into a compact JSON object, compresses it with the browser's built-in `CompressionStream('deflate-raw')`, encodes it as URL-safe base64, and puts it in the URL hash:

```text
https://your-site.example/#g=<compressed bouquet and letter>~<photo>
```

- The part after `#` is never sent to the web server. The server only ever sees a request for the page.
- If you added a photo, it comes after a `~`. The photo is resized and re-encoded in the browser (WebP, with a JPEG fallback) to about 40 KB or less.
- Every shared link opens **view-only**. The recipient sees the bouquet, the letter, and the photo, with play, pause, and turntable controls. They never see the editor.
- Older link formats (`#g0=` and `#b=`) still open, also view-only.
- While you edit, the address bar stays at `#studio`. Copying the URL from the address bar never shares an editable bouquet. Your draft is stored separately in `localStorage` under `flora-studio:draft:v1`.
- **Preview gift** in the studio shows you exactly what the recipient will see, with a banner to return to editing.

**Link length.** A bouquet with a letter is usually a few hundred to a couple of thousand characters. A photo adds up to about 55,000 characters. Browsers handle URLs that long, but some chat apps, email clients, and URL shorteners cut long links. If a link with a photo gets cut off, send it through a different app or remove the photo.

## Privacy

- Flora Studio has no server-side code. Nothing you type or upload is sent anywhere by the app.
- **Visit counter.** Each page load sends one request to [Abacus](https://abacus.jasoncameron.dev), a free counter API. The request carries no cookies, no referrer, and none of your bouquet, letter, or photo. Like any web request, it reveals your IP address to that service. A browser tab is counted once per session, and visits from `localhost` are never counted. If the service is down, the count is simply hidden.
- Drafts live only in your browser's `localStorage`. Clearing site data deletes them.
- Photos are processed on your device. The only copy that leaves it is the compressed one inside the link you choose to send.
- Anyone who has the link can see everything in it, including the photo. Treat a gift link like the message itself.
- The seal question is a playful lock, not encryption. The answer is stored as a hash in the link, and the letter's content is in the link too. Do not use it to protect secrets.
- **Cloudflare Web Analytics**, once you turn it on, records anonymous page views. It uses no cookies and no fingerprinting, and it never sees what's inside a gift link: the part after `#` is not sent to any server.
- The page loads Google Fonts. There are no other analytics, ads, or trackers.

## Running locally

Browsers only load ES modules over HTTP, so open the folder through a local server, not as a `file://` path.

```bash
# Python 3
python -m http.server 4173

# or Node
npx serve -l 4173 .
```

Then open:

| URL | What it shows |
| --- | --- |
| `http://localhost:4173/` | Landing page |
| `http://localhost:4173/#studio` | Studio, with the **Bouquet**, **Flowers**, **Wrap**, **Style**, and **Letter** tabs |
| `http://localhost:4173/#g=...` | A gift link, view-only |

There is nothing to install and nothing to build. Edit a file and reload.

To test the exact production build, with Cloudflare's headers and redirects, run `npm run preview`. It needs Node.js 18 or newer; see [Deploying](#deploying).

## Keyboard shortcuts

Shortcuts are ignored while you type in a text field.

**Everywhere**

| Action | Input |
| --- | --- |
| Orbit the bouquet | Drag |
| Zoom | Scroll or pinch |
| Reset the camera | Double-click or `R` |

**Studio**

| Key | Action |
| --- | --- |
| `H` | Show or hide the studio panel |
| `S` | Next render style |
| `W` | Toggle the wrap or vase |
| `A` | Turntable on or off |
| `Space` | Pause or play |
| `C` | Copy a PNG of the bouquet |
| `Esc` | Close the open letter |

**Gift view**

| Key | Action |
| --- | --- |
| `A` | Turntable on or off |
| `Space` | Pause or play |
| `R` | Reset the camera |
| `Esc` | Close the letter or the photo |

## Browser support

Flora Studio targets current versions of Chrome, Edge, Firefox, and Safari on desktop and mobile. It needs:

- WebGL
- ES modules and import maps
- `CompressionStream` and `DecompressionStream` (Chrome 80+, Firefox 113+, Safari 16.4+)

Photo upload accepts any image format the browser can decode. Some formats, such as HEIC on non-Apple browsers, may not open.

## Project structure

```text
flora-studio/
├── index.html                    # Single page: landing, studio, and gift view
├── styles/main.css               # Themes, landing, studio dock, letters, gift view
├── assets/
│   ├── favicon.svg
│   └── og-image.jpg              # 1200×630 social preview image
├── src/
│   ├── main.js                   # Entry point, hash routing, gift view, animation loop
│   ├── core/
│   │   ├── spec.js               # Bouquet data model, presets, link encode and decode
│   │   ├── photo.js              # Photo resize, compression, and validation
│   │   ├── draft.js              # Autosave drafts to localStorage
│   │   ├── visits.js             # Anonymous visit counter (Abacus API)
│   │   └── math.js               # Shared math helpers
│   ├── flora/                    # Parametric petals, species, wraps, vases, mesh builders
│   ├── render/                   # Point-Line shaders, Three.js styles, ASCII, orbit viewport
│   ├── ui/                       # Landing, studio dock, letter templates, stationery art, overlays
│   └── vendor/three/             # Three.js 0.187.0 runtime files and their MIT license
├── 404.html                      # Not-found page
├── robots.txt
├── _headers                      # Cloudflare security and cache headers (CSP hash filled in at build)
├── _redirects                    # /studio → /#studio
├── scripts/build.mjs             # Copies runtime files into dist/ and checks them (no dependencies)
├── wrangler.toml                 # Cloudflare Workers settings (serves dist/)
├── package.json                  # npm run build / preview / deploy
├── docs/screenshots/             # Images used in this README (not deployed)
├── .github/workflows/
│   └── deploy-pages.yml          # Optional GitHub Pages deploy (manual)
├── .nojekyll
├── LICENSE
└── README.md
```

## Deploying

Flora Studio deploys to **Cloudflare Workers** as a static-assets Worker. There is no server code. The repository has no runtime dependencies. `npm run build` runs a small Node script, `scripts/build.mjs`, that copies only the files the browser needs into `dist/`:

- `index.html`, `404.html`, `robots.txt`
- `assets/`, `src/`, `styles/`
- `_headers` and `_redirects` (Cloudflare reads these and doesn't serve them)
- the license, as `LICENSE.txt`

The README, screenshots, scripts, and config files are not deployed.

The build also checks a few things and stops with an error if one fails:

- `index.html` still has exactly one inline script (the import map).
- The Content Security Policy hash matches that import map. The build writes the hash itself, so editing the import map never breaks the site.
- No file is over Cloudflare's 25 MiB limit.

`wrangler.toml` tells Cloudflare to serve `dist/` and to answer unknown paths with `404.html`.

### Option A: Connect your Git repository (recommended)

1. In the Cloudflare dashboard, open **Workers & Pages → Create → Import a repository**, and pick this GitHub repository.
2. Use these settings:

   | Setting | Value |
   | --- | --- |
   | Project name | `flora-studio` (must match `name` in `wrangler.toml`) |
   | Build command | `npm run build` |
   | Deploy command | `npx wrangler deploy` |
   | Root directory | *(leave empty)* |

3. Select **Deploy**. Every push to `main` builds and deploys again.

The site goes live at `https://flora-studio.<your-subdomain>.workers.dev`.

### Option B: Upload from your computer

```bash
npx wrangler login     # once
npm run deploy         # builds dist/ and uploads it
```

### Preview the production build locally

```bash
npm run preview        # builds dist/ and serves it with Cloudflare's local runtime
```

This applies the same headers, CSP, `/studio` redirect, and 404 page as production. On Windows, if it stops with "access violation in the runtime", install the latest [Microsoft Visual C++ Redistributable](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist) and try again.

### Turn on Cloudflare Web Analytics

Web Analytics is free, uses no cookies, and doesn't fingerprint visitors. How you turn it on depends on the address you use.

**On the `workers.dev` address** (or any domain not on Cloudflare):

1. In the dashboard, open **Analytics & Logs → Web Analytics → Add a site**.
2. Enter your hostname, for example `flora-studio.<your-subdomain>.workers.dev`.
3. Copy the **token** from the snippet Cloudflare shows. It's the value after `"token":`.
4. In the Worker, open **Settings → Build → Variables and secrets** and add a build variable named `CF_WEB_ANALYTICS_TOKEN` with that token.
5. Deploy again. The build adds the analytics script to `index.html`, and the build log says `web analytics on`.

**On a custom domain that uses Cloudflare DNS:** add the site under **Web Analytics** and choose the automatic setup. Cloudflare adds the script for you, so leave `CF_WEB_ANALYTICS_TOKEN` unset to avoid counting each visit twice.

Either way, no code change is needed. The Content Security Policy in `_headers` already allows `static.cloudflareinsights.com` (the script) and `cloudflareinsights.com` (where it sends data). Page views, visitors, referrers, countries, devices, and Core Web Vitals show up under **Web Analytics**.

The landing page's visit badge is separate from this. It reads its own counter (see [Privacy](#privacy)).

### Custom domain

In the Worker, open **Settings → Domains & Routes → Add → Custom domain**. The domain's DNS must be on Cloudflare. The record and the HTTPS certificate are then set up for you.

### What's configured for production

| File | Purpose |
| --- | --- |
| `_headers` | Content Security Policy, HSTS, `nosniff`, clickjacking protection, referrer and permissions policies. Caches Three.js for 7 days and images for 1 day. Code and HTML revalidate on every visit, since their file names don't change between releases. |
| `_redirects` | Sends `/studio` to `/#studio`. |
| `404.html` | Styled "page not found" page, served for unknown paths. |
| `robots.txt` | Allows search engines. |
| `wrangler.toml` | Worker name, the `dist/` assets folder, and 404 handling. |

If you add another outside service (fonts, an API, an embed), add its domain to the `Content-Security-Policy` line in `_headers`. Otherwise the browser will block it.

### Before you go live

- **Preview image URL.** Social sites need a full URL for the preview image. After the first deploy, change `og:image` in `index.html` from `./assets/og-image.jpg` to your real address, for example `https://flora-studio.<your-subdomain>.workers.dev/assets/og-image.jpg` or your custom domain. You can also add `<meta property="og:url" content="https://your-domain/">`.
- **Visit counter.** The counter uses the namespace `flora-studio-anuragdotdev` and the key `visits`, set at the top of `src/core/visits.js`. It is created on the first real visit. If you fork the project, change the namespace so your visits don't add to someone else's count.

### Other hosts

Cloudflare Pages and Netlify read the same `_headers` and `_redirects` files. Use `npm run build` as the build command and `dist` as the output directory. Any other static host works too: upload the contents of `dist/`, then set up the headers in that host's own format.

There is also a GitHub Pages workflow in `.github/workflows/deploy-pages.yml`. It only runs when you start it from the **Actions** tab, so it won't run on every push alongside Cloudflare.

## Contributing

Issues and pull requests are welcome.

- Keep it build-free. Code should run straight from the files, using plain ES modules. `scripts/build.mjs` only copies files; it must never transform them.
- Match the existing style: small modules, no frameworks, no new runtime dependencies.
- Keep link compatibility. Old gift links should keep opening. If you change the link format, add a new field or prefix instead of changing what an existing one means.
- Test in at least one Chromium browser and one non-Chromium browser, and check the gift view on a narrow screen.

## Credits and license

- Flora Studio is released under the [MIT License](LICENSE). Copyright (c) 2026 Anurag Jha.
- [Three.js](https://threejs.org/) 0.187.0 is included under `src/vendor/three/` under the MIT License. See [`src/vendor/three/LICENSE`](src/vendor/three/LICENSE).
- Fonts are served by [Google Fonts](https://fonts.google.com/) under their own open licenses.
