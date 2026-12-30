# Minimalist Jewellery — Shopify theme

The live theme for https://minimalistjewellery.com. It is a blank Online Store
2.0 theme whose `layout/theme.liquid` mounts the compiled storefront app, so the
whole storefront (browsing, filters, quick view, bag) is that one app.

## What's here
- `assets/mj-app.js` — the compiled storefront app (source is on the `main` branch of
  this repo). Its styles are inlined from `snippets/mj-style.liquid`.
- `assets/mj-montserrat.woff2` — the site's one font, Montserrat (SIL Open Font License),
  served from the store itself. How it is made is in the README on `main`.
- `layout/theme.liquid` — loads the app into `<div id="root">`.
- `snippets/mj-shell.liquid` — the banner (new pieces and "Contact us"), header (the
  "Menu" and currency buttons, the logo, search, account, saved pieces, bag) and (home page) hero, written
  into the page so they show before the app's script has arrived. The app takes these
  elements over when it starts, so their markup must match `src/components/Header.tsx`
  and `src/components/Hero.tsx` on `main` exactly. Change them together. What the menu
  offers (`src/components/Menu.tsx`) comes from the catalogue: a shape, gold, carat, price
  or style is listed as soon as a published piece has it.
- `templates/collection.mj-pieces.liquid` — the live catalogue as JSON, 100 pieces at a
  time (`/collections/all?view=mj-pieces&page=1`): every product published to the
  Online Store, with its price, stock, options, photos (the first 16), video and `spec`
  metafields. There is no limit on how many products it can list.
- `snippets/mj-catalog.liquid` — in the page's head: the shop's details for the app, and
  the requests for all the parts of the catalogue and for the day's exchange rates (Shopify's
  own file), started before the app has arrived. Prices are kept, and charged at checkout, in
  the shop's currency (US dollars); the app shows them in the visitor's (README on `main`).
- `assets/mj-cat.png` — the client's cat mark (warm-brown lines, terracotta eyes and nose),
  shown beside the logo and on the password page.
- `assets/mj-icon-96.png`, `mj-icon-192.png`, `mj-icon-180.png` — the client's cat on cream:
  the icon in browser tabs, Google's results and on home screens. Keep these file names:
  Google looks for the icon at a steady address, and shows a new one only after its own
  next visit (days to weeks).
- `assets/mj-share.jpg` — the picture shown when someone shares a link to the shop (a
  piece's own photo is used on its page): the cat and the name on white, like the pages.
- The brand films and mood photos are not theme files: they live in Shopify's Files
  (Content → Files, `mj-film-…` and `mj-mood-…`) and their addresses are listed in
  `src/data/brandMedia.ts` on `main`. The hero's two stills are the first frames of two of
  them; their addresses are also in `snippets/mj-shell.liquid` and `layout/theme.liquid`. The shell's empty `.hero-film` layer is where the
  app plays the films behind the hero.
- `assets/mj-cuts.webp` — the twelve diamond pictures used by the menu and the shape
  pickers, in one 4 × 3 grid (a copy of `public/img/cuts.webp` on `main`; pictures of the
  cuts, not photos of the shop's stones). `layout/theme.liquid` passes its address to the app.
- Every other template is empty (`{"sections": {}, "order": []}`) — the app renders all
  views. A product URL opens that piece; a collection URL opens that category; a
  search URL (`/search?q=emerald`) opens the matching pieces.
- `layout/password.liquid` — branded "opening soon" gate.

## Where things are managed
- **Products, prices, stock, photos, videos** — Shopify admin. Nothing is
  hard-coded here; publish a product to the Online Store and it appears. Also add it to
  its category's collection (Rings, Bracelets…), which the menu links go by.
- **A piece in gold and silver** — one product with two options, "Metal" (White Gold, Yellow
  Gold, Rose Gold, Silver) and "Purity" (10K, 14K, 18K; 925 for Silver): ten variants, each
  with its own price. The site shows one card with the four metals as dots; the piece's window
  asks for Silver, 10K, 14K or 18K first (14K is chosen to begin with), then the gold's colour.
  The site puts silver first everywhere, whatever the order here in Shopify. Until somebody
  chooses, the shop is a mix of the golds, each piece in the one that suits it and its neighbours.
  Once a piece has prices, a purity without one can't be picked.
  A photo belongs to a gold when its file name says so (`…-white-gold-…`,
  `…-yellow-gold-…`, `…-rose-gold-…`); any other photo is shown with all of them. The first photo
  of each gold is the one on the card: from the front, on white. Silver is shown with white gold's
  photos and film, and the window says so, until it has photos of its own (`…-silver-…`).
  The codes (SKU) end in -WG, -YG, -RG and -SS; the three purities of a colour share one.
- **Its film** — one film that shows the golds one after another. The `spec.film` field says
  how long each part is, in seconds and in order (`White Gold 20.03, Yellow Gold 20.03, Rose
  Gold 20.03`), so that "Video" on the site plays only the part with the chosen gold. Each part
  has to be one slow, even turn that begins at the front, on white. Leave the field empty for any
  other film: it goes with every gold.
- **Turning a piece by hand ("360°")** — `turn-<code>.bin` in Content → Files holds the pictures
  of that turn, made from the film, and `snippets/mj-turns.liquid` says which part of the file shows
  which gold. Never delete these files: without one, its piece can't be turned. How to make them for
  new pieces is in the README on `main`.
- **One design in several sizes** — make each size a product and give them all the same
  design name (`spec.design`): the site shows them as one card with the carat weights to
  pick from.
- **A piece without a price** shows "Price on request" and an "Ask for the price" button. It must
  not be possible to order it for $0 through Shopify itself, so until it has a price it is
  tracked with no stock and doesn't sell when out of stock. When you set its price, also
  switch "Track quantity" off (made to order), or nobody can buy it. That goes for each of its
  variants. Give the yellow and rose ones their own front photo then too: Shopify's checkout
  shows a variant's photo, or else the piece's first one, which is white gold.
- **The first collection** (61 pieces photographed on dark blue) is kept in Shopify as drafts
  with the tag `blue-collection`. Publish them again and the site shows them as before: which
  photo leads, which pieces share a card and their order are in `src/data/curation.ts`.
- **Checkout, payments, orders** — Shopify's own hosted checkout.
- **Design / behaviour** — the app source on `main`.

## Updating the app
Shopify is connected to this branch and pulls every push.
1. On `main`: `npm run build -- --base=./`
2. Copy `dist/assets/index-*.js` over `assets/mj-app.js`, and rewrite
   `snippets/mj-style.liquid` as its first comment line followed by `<style>` +
   `dist/assets/index-*.css` + `</style>`.
3. Commit and push. (Pull first — Shopify's theme editor commits here too.)
   Two pushes in a row: wait until Shopify shows the first one, or it can miss the second.
   Then push once more with the missed files changed again (a push of this file alone does
   nothing: Shopify only looks at the theme's own folders).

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
  and quantities only, nothing personal), and so are the country they pick for the currency,
  their ring size, and how big their screen is (from the ring sizer).
- Shopify sets the security headers (HTTPS only, no framing, no MIME sniffing)
  and handles card data (PCI DSS Level 1); a theme can't change either.
