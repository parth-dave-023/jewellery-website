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
- `snippets/mj-shell.liquid` — the offer banner, header and (home page) hero, written
  into the page so they show before the app's script has arrived. The app takes these
  elements over when it starts, so their markup must match `src/components/Header.tsx`
  and `src/components/Hero.tsx` on `main` exactly. Change them together.
- `snippets/mj-catalog.liquid` — hands the app the live catalogue
  (`window.MJ_PRODUCTS`): every product published to the Online Store, with its
  price, stock, options, photos, video and `spec` metafields. It is written at the
  end of the page, so the page can be drawn while it is still arriving.
- `assets/mj-hero.png` — the homepage hero photo; `assets/mj-hero-m.jpg` is its square
  middle crop for phones held upright (same framing, smaller file).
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
