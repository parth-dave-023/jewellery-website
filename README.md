# Minimalist Jewellery — storefront

The storefront for [minimalistjewellery.com](https://minimalistjewellery.com), which runs on
Shopify. It is a single-page app written with React's API (Vite + TypeScript) and run on
Preact, which keeps the script small for slow phones and networks, embedded in a blank
Shopify theme.

## How it fits together

- **`main` branch** — the app's source code (this branch).
- **`shopify` branch** — the Shopify theme: the compiled app (`assets/mj-app.js`, with its
  styles inlined from `snippets/mj-style.liquid`), the fonts and hero photos, plus a handful
  of Liquid files. Shopify is connected to this branch and updates the live theme on every
  push.
- **Shopify admin** — products, prices, stock, photos and videos. None of that lives in
  this repo. The theme hands the published catalogue to the app
  (`snippets/mj-catalog.liquid` → `window.MJ_PRODUCTS`), and checkout is Shopify's own.

## What the storefront reads from each product

Standard Shopify fields: title, price, inventory, options (e.g. Size), photos and video.

Optional metafields in the `spec` namespace: `type`, `shape`, `metal`, `purity`, `stone`,
`stone_detail`, `carat`, `gold_weight` (metal weight in grams), `style`, `tag`, `blurb`,
`video_url`. `shape` and `metal` may list more than one value, separated by commas
(e.g. `Yellow Gold, White Gold`); a piece made in two metals at once joins them with `&`
(`Rose Gold & White Gold` shows as "14K Rose & White Gold"). Anything left blank is simply
not shown.

A piece shows "Price on request" and cannot be added to the bag until it has both a price
and stock in Shopify.

## Run locally

```bash
npm install
npm run dev      # http://localhost:3004
```

Local dev previews a snapshot of the live catalogue (`src/data/previewCatalog.json`) and a
demo checkout; nothing from it ships to the store.

## Shopify's own pages

Policy pages (`/policies/...`) and pages written in Shopify admin (Online Store → Pages, e.g.
About Us and Contact) are shown inside the app's header and footer: `layout/theme.liquid`
passes their content to the app in `<template id="mj-native">`. The Contact page gets
Shopify's contact form, so messages arrive in the store's email inbox.

## Publish a change

1. On `main`: `npm run build -- --base=./`
2. On the `shopify` branch (pull first — Shopify's theme editor commits there too), copy
   `dist/assets/index-*.js` over `assets/mj-app.js`, and rewrite `snippets/mj-style.liquid`
   as its first comment line followed by `<style>` + `dist/assets/index-*.css` + `</style>`.
   If `public/img/hero-m.jpg` changed, copy it over `assets/mj-hero-m.jpg`.
3. Commit and push `shopify`. Shopify picks it up within a minute.

## Speed

The site is built to stay quick on low-end phones and slow connections:
- Photos come from Shopify's image CDN at the width each screen needs (`srcset`), and the
  second "hover" photo is only fetched on devices with a mouse.
- Phones held upright get a square crop of the hero photo (`hero-m.jpg`), preloaded by the
  theme with the same media query as `src/components/Hero.tsx`.
- Fonts are self-hosted and preloaded; the styles are inlined; the script loads from the
  top of the page.
- The theme writes the top of the page (offer banner, header and, on the home page, the
  hero photo and text) into the HTML itself (`snippets/mj-shell.liquid`), so it appears
  before the script has arrived. `src/main.tsx` uses Preact's own `render()`, which takes
  those elements over as they are instead of drawing them again. Keep that snippet's
  markup identical to `src/components/Header.tsx` and `src/components/Hero.tsx`.
- The product catalogue (`window.MJ_PRODUCTS`) sits at the end of the page, so it never
  holds up the first paint.
- Films load only when they come near the screen, and stay paused (showing a still) on
  data-saver or very slow connections and for reduced-motion settings.
