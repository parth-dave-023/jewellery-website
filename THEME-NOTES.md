# Minimalist Jewellery — Shopify theme

The live theme for https://minimalistjewellery.com. It is a blank Online Store
2.0 theme whose `layout/theme.liquid` mounts the compiled storefront app, so the
whole storefront (browsing, filters, quick view, bag) is that one app.

## What's here
- `assets/mj-app.js` — the compiled storefront app (source is on the `main` branch of
  this repo). Its styles are inlined from `snippets/mj-style.liquid`.
- `assets/mj-jost.woff2`, `assets/mj-marcellus.woff2` — the two fonts (Jost and
  Marcellus, SIL Open Font License), served from the store itself.
- `layout/theme.liquid` — loads the app into `<div id="root">`.
- `snippets/mj-shell.liquid` — the banner (new pieces and the shop's email), header and
  (home page) hero, written
  into the page so they show before the app's script has arrived. The app takes these
  elements over when it starts, so their markup must match `src/components/Header.tsx`
  and `src/components/Hero.tsx` on `main` exactly. Change them together.
- `snippets/mj-catalog.liquid` — hands the app the live catalogue
  (`window.MJ_PRODUCTS`): every product published to the Online Store, with its
  price, stock, options, photos, video and `spec` metafields. It is written at the
  end of the page, so the page can be drawn while it is still arriving.
- `assets/mj-hero.png` — the homepage hero photo; `assets/mj-hero-m.jpg` is its square
  middle crop for phones held upright (same framing, smaller file).
- `assets/mj-cat.png` — the client's cat mark in the site's ink (its orange eyes kept),
  shown beside the logo and on the password page; `assets/mj-icon-48.png` and
  `assets/mj-icon-180.png` are the browser-tab and home-screen icons made from it.
- The brand films and mood photos are not theme files: they live in Shopify's Files
  (Content → Files, `mj-film-…` and `mj-mood-…`) and their addresses are listed in
  `src/data/brandMedia.ts` on `main`. The shell's empty `.hero-film` layer is where the
  app plays the films behind the hero.
- `assets/mj-cuts.webp` — the twelve diamond pictures used by the shape pickers, in one
  4 × 3 grid (a copy of `public/img/cuts.webp` on `main`; computer renders, not photos
  of the shop's stones). `layout/theme.liquid` passes its address to the app.
- Every template is empty (`{"sections": {}, "order": []}`) — the app renders all
  views. A product URL opens that piece; a collection URL opens that category.
- `layout/password.liquid` — branded "opening soon" gate.

## Where things are managed
- **Products, prices, stock, photos, videos** — Shopify admin. Nothing is
  hard-coded here; publish a product to the Online Store and it appears.
- **Checkout, payments, orders** — Shopify's own hosted checkout.
- **Design / behaviour** — the app source on `main`.

## Updating the app
Shopify is connected to this branch and pulls every push.
1. On `main`: `npm run build -- --base=./`
2. Copy `dist/assets/index-*.js` over `assets/mj-app.js`, and rewrite
   `snippets/mj-style.liquid` as its first comment line followed by `<style>` +
   `dist/assets/index-*.css` + `</style>`.
3. Commit and push. (Pull first — Shopify's theme editor commits here too.)

## Security rules (keep them)
- Payments happen only in Shopify's own hosted checkout. The app never shows a
  payment form: its demo checkout exists only in local previews (`npm run dev`)
  and is left out of `assets/mj-app.js`. After a build, `grep "Card number"
  assets/mj-app.js` must find nothing.
- Anything a visitor can type (search words, the contact form) is never written
  into the page raw: use `| escape` in HTML and `| json` inside scripts.
- The app's script is linked with a full `https://` address
  (`layout/theme.liquid`); keep it that way, and load no scripts from other sites.
- The bag and wishlist are kept in the shopper's browser (`localStorage`, pieces
  and quantities only, nothing personal).
- Shopify sets the security headers (HTTPS only, no framing, no MIME sniffing)
  and handles card data (PCI DSS Level 1); a theme can't change either.
