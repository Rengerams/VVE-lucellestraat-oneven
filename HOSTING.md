# Hosting & Deployment Guide

This project compiles to a pure static website in `dist/` (no backend server required). It uses relative asset paths (`base: './'`) so it works both at a domain root (`https://example.com/`) **and** under a subpath (`https://user.github.io/VvE-Quorum-Dispute-Notice/`).

## Build Locally

```bash
npm install
npm run lint
npm test
npm run build
```

Preview the exact production build in your browser:

```bash
npm run preview
```

Then open the printed URL (default `http://localhost:4173/`).

## Deploy Online (Pick Any Host)

### Option 1 — Netlify Drop (fastest, no CLI)
1. Run `npm run build`.
2. Go to [https://app.netlify.com/drop](https://app.netlify.com/drop).
3. Drag and drop the `dist/` folder onto the page.
4. `public/_headers` is already copied into `dist/` for caching and security headers.

### Option 2 — Cloudflare Pages
- Connect your repo with:
  - **Build command:** `npm run build`
  - **Output directory:** `dist`
- Or run `npx wrangler pages deploy dist`.
- `public/_headers` is applied automatically.

### Option 3 — Vercel
- Import the repository (settings are preconfigured in `vercel.json`):
  - **Build command:** `npm run build`
  - **Output directory:** `dist`
- Or run `npx vercel --prod`.

### Option 4 — GitHub Pages (subpath-safe)
- Publish the contents of `dist/` to your `gh-pages` branch (or use GitHub Actions `actions/upload-pages-artifact` with `path: dist`).
- `public/.nojekyll` and relative asset paths (`./`) ensure PDFs, images, 3D textures, `manifest.json`, and `sw.js` all resolve under `/<repo-name>/`.

### Option 5 — Any Web Server (Nginx / Apache / Shared Hosting)
Upload everything **inside** `dist/` to your public web root (e.g. `public_html/` or `/var/www/html/`). Make sure `index.html`, `sw.js`, `manifest.json`, and `assets/` are all served over HTTPS (required for Service Worker / PWA offline caching).

## Environment Variables & Security

- `VITE_GOOGLE_MAPS_API_KEY` *(optional)*: enables the **Kaart** tab.
  - Because this is a client-side site, Vite embeds `VITE_GOOGLE_MAPS_API_KEY` into the built JS bundle.
  - **Before publishing publicly**, restrict this key in Google Cloud Console using **HTTP referrer restrictions** (e.g. `https://your-domain.com/*`) and limit it to **Maps JavaScript API** + **Places API (New)**.
  - If unset or left as the `MY_GOOGLE_MAPS_API_KEY` placeholder, the **Kaart** tab shows a friendly fallback notice and the rest of the site and 3D game continue working normally.
- `GEMINI_API_KEY` is **not** prefixed with `VITE_` and is **never** bundled into `dist/`.

## Notes on Assets & Privacy

- `dist/` includes only the **41 actively referenced** PDFs, diagrams, and optimized damage photos (`public/assets/aistudio/`, ~11.9 MB; 25 unused duplicates removed and raw 12 MP JPEGs resized to max 1600 px with EXIF metadata stripped).
- Review the PDFs in `public/assets/aistudio/` for personal data (names, addresses, signatures) before publishing to a public URL.
