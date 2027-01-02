# Minimalist Jewellery — storefront

The storefront for [minimalistjewellery.com](https://minimalistjewellery.com), which runs on
Shopify. It is a single-page app written with React's API (Vite + TypeScript) and run on
Preact, which keeps the script small for slow phones and networks, embedded in a blank
Shopify theme.

## How it fits together

- **`main` branch** — the app's source code (this branch).
- **`shopify` branch** — the Shopify theme: the compiled app (`assets/mj-app.js`, with its
  styles inlined from `snippets/mj-style.liquid`), the font and the logo pictures, plus a
  handful of Liquid files. Shopify is connected to this branch and updates the live theme on every
  push.
- **Shopify admin** — products, prices, stock, photos and videos. None of that lives in
  this repo. The theme hands the published catalogue to the app
  (`snippets/mj-catalog.liquid` → `window.MJ_FEED`), and checkout is Shopify's own.

## What the storefront reads from each product

Standard Shopify fields: title, price, inventory, options (e.g. Size), photos and video.

Optional metafields in the `spec` namespace: `type`, `shape`, `metal`, `purity`, `stone`,
`stone_detail`, `carat`, `gold_weight` (metal weight in grams), `style`, `tag`, `blurb`,
`video_url`. `shape` and `metal` may list more than one value, separated by commas
(e.g. `Yellow Gold, White Gold`); a piece made in two metals at once joins them with `&`
(`Rose Gold & White Gold` shows as "14K Rose & White Gold"). Anything left blank is simply
not shown.

A piece that comes in several metals has two Shopify options: `Metal` (White Gold, Yellow Gold,
Rose Gold, Silver) and `Purity` (10K, 14K, 18K; 925 for silver), ten variants in all, each with
its own price. `src/shopify.ts` makes one app product per metal of it, with that metal's photos
and part of the film, and the purities as its `variants`; the shop shows them together on one
card. A piece whose only option is `Metal` works too. Silver has no photos of its own: it is
shown in white gold, and its window says so (`shownIn`).

Wherever there is a metal to choose, silver comes first, then white, yellow and rose gold,
whatever their order in Shopify (`ALL_METALS` in `src/data/products.ts`), as the client wishes
(30 Dec 2026).

A piece shows "Price on request" and cannot be added to the bag until it has both a price
and stock in Shopify.

## Prices in the visitor's currency

Prices are typed into Shopify in US dollars, and Shopify's checkout charges US dollars. The
pages show them in the currency of the country the visitor is in; the small button beside
"Menu" opens a list where they can pick another country. That holds while they go through the
shop; after a reload, or when they open the shop again, it is their own country's currency once
more, and they pick again if they want to (asked for on 2 Jan 2027). All of it is in
`src/currency.ts`, the button and list in `src/components/CurrencyPicker.tsx`:

- The country comes from Shopify, which works it out from the visitor's internet address and
  sends it with every page; no other service is asked. If it can't tell, prices stay in dollars.
- The rates are Shopify's own daily file (`https://cdn.shopify.com/s/javascripts/currencies.js`).
  `snippets/mj-catalog.liquid` asks for it at the top of the page. Without it prices are in
  dollars, and opening the list tries again.
- A converted price is rounded (four figures at most: ₹3,55,300). Beside it, and under the
  bag's total, stands what checkout charges, to the cent. Visitors shown dollars see no such line.
- Filters, sorting and links to a price range always work in dollars underneath.
- The shop's own currency is read from Shopify. If it is changed to rupees there, type the prices
  in rupees; the site needs no change (tested 29 Dec 2026).

Checkout can only charge other currencies with Shopify Payments, which isn't offered to shops
in India (December 2026). If that changes, switch the currencies on in Shopify admin → Markets
and send the visitor's country along with the cart; the note about dollars then has to go.

## The metal the shop is seen in

Every piece comes in every metal, and the shop has to look like it (the client's wish, 30 Dec
2026; until then every photo was in white gold, which looks grey on rows of small stones).

- **Until somebody chooses, the shop is a mix** of yellow, rose and white gold, led by yellow
  (`src/data/mix.ts`). A piece has the same gold everywhere on the site, neighbours differ
  where they can, and a new piece finds its place by itself. White gold is only seen where one
  large, bright stone carries the photo. `SEEN_IN` in `src/data/curation.ts` fixes the pieces in the
  large pictures by hand, and `NOT_SEEN_IN` lists the golds in which a piece's photos aren't good.
- **One press puts the whole shop in one metal**: the row "All, Silver, White gold, Yellow gold,
  Rose gold" above both lists of pieces (`src/components/MetalSwitch.tsx`). The filters, the stone
  shapes, the menu, the finder's last answer and links with `?metal=…` set the same choice
  (`metal` in `src/store.tsx`), which is remembered in the visitor's browser. It changes the photos,
  not which pieces are listed.
- **No card names a metal nobody chose**: it says "4 metals" beside its four dots, and "Yellow
  Gold" once that is chosen, there or for the whole shop.

## How the shop is arranged

`src/data/curation.ts` decides the order pieces appear in, which photo each one leads
with, and which listings are really one design (shown as one card with metal and carat
choices). Every entry is a Shopify product handle: a handle missing from the store is
skipped, and a new piece that isn't listed goes to the end of its category.

The arrangement follows the client's rules (December 2026):
- One category at a time (bracelets, necklaces, earrings, rings), never mixed in a row;
  within a category, similar photos sit together, darker shots first.
- No photo on the blue display bust as a piece's first photo; those appear on hover or
  inside the piece's window.
- Listings that differ only in size or metal share one card; pieces whose stones differ
  in colour stay separate.
- The pieces in "Turn it yourself" (`TURN_PIECES` in `src/data/content.ts`): one from each
  category, all with a film that goes all the way round.

When a new piece is added in Shopify, give it a photo from the front in each gold, on white, as
the first of that gold's photos, or name the photo it should lead with in `LEAD_PHOTO`.

Every page is pure white, like the photos, so a piece sits straight on it (the client's wish,
30 Dec 2026; the pages were ivory and cream before). On the white stand his own brand colours,
with no black and no blue: warm brown for the thin words and lines, terracotta for what you
press and what is chosen, amber for the finest lines. There are no cream or brown areas. They
are set once, at the top of `src/styles/global.css`, with how well each can be read on white.

The logo is the client's cat mark (thin warm-brown lines, terracotta eyes and nose)
beside two lines, "MINIMALIST JEWELLERY" and under its middle "by Dave’s" (asked for on
2 Jan 2027), on every screen size (styles under "The logo" in `src/styles/global.css`). It is one
shape that grows and shrinks with the room between the menu and the icons; phones narrower
than 360px leave the cat out. "DΛVE’S" is lettered as on his Etsy shop, with an
A without its bar; for a screen reader it is "Dave’s". The whole site is in the logo's font,
Montserrat, in its thin weights (SIL Open Font License, `public/fonts/OFL.txt`): one file,
`public/fonts/mj-montserrat.woff2`, made with `tools/make-font.py`. The icon in browser tabs, in
Google's results and on home screens (`public/img/icon-96.png`, `icon-192.png`, `icon-180.png`)
is the client's cat on cream, a picture he chose for it (29 Dec 2026), cropped a little closer
and with stronger lines so it still reads at 16 pixels. The top banner links this season's
new pieces and the contact form. The hero's main button is "Buy now".

## Contact form

The shop's email address is never shown on the site, nor written into its pages. Customers
write through the contact form (`src/components/ContactForm.tsx`), which is in three places:
the Ask us panel near the foot of the home page, the contact page (`/pages/contact`), and a
window that every "Contact us" link opens, as does "Ask for the price" on an unpriced piece.

Shopify emails each message to the address under **Settings → Notifications → Sender email**
in Shopify admin; change it there. Shopify marks messages it suspects with `[SPAM]` in the
subject but still delivers them. Its spam check (hCaptcha) runs before a message is sent; now
and then it shows the customer a page of its own first, then brings them back to the shop,
where "Message sent" is shown either way (`src/contact.ts`).

Shopify writes the shop's email into its policy texts. `layout/theme.liquid` turns it into a
link to the contact form on the site; Shopify's own checkout still shows the text as written.

## Brand films and moodboard

`src/data/brandMedia.ts` lists the client's brand films and photos (AI-made mood pictures,
not pieces from the shop), kept in Shopify's Files (Content → Files, named `mj-film-…` and
`mj-mood-…`).
- The hero plays the films behind its words, in a random order, fading from one to the
  next: upright films on upright screens, the wide film on wide ones. They start once the
  page has finished loading and the hero is on screen, pause while a piece's window, the
  bag or search is open (or the tab is hidden), and stay off for reduced-motion and
  data-saver settings. A pause button sits in the hero's corner.
- The moodboard (after "New this season") shows them all in one row to swipe.
- The upright films are web copies (`mj-film-…-tall-web.mp4`, 576 × 1024) uploaded as
  plain files: Shopify's own copies of upright videos are only 404 × 720, and its
  originals don't stream on iPhones.
- These films never go in "Turn it yourself" or under "Video": those show real pieces.

## Find your piece

"What are you looking for?" with four pictures (a ring, a necklace, earrings, a bracelet) and
then two or three more questions, one at a time: the style, for some the stone's shape, and the
metal (`src/components/Finder.tsx`; the questions and the matching in `src/data/finder.ts`).
Nothing is chosen beforehand: a press on a picture is the answer and brings the next question.
Every question can be skipped, "Back" and the answers at the top go back, and "Show all" goes to
the pieces at any time. An answer is only offered while there is a piece for it, so nobody ends
with nothing; every picture is one of the shop's pieces, and the numbers are the ones the shop's
own filters give. A piece opens in the metal and, for a ring, the size they chose. The first
question stands on the home page (`FinderBand`); it also opens from the hero, the menu, the top
of a list and the foot of the page, and by its own link:
`https://minimalistjewellery.com/#find-your-piece` (the old `#find-your-ring` still works and
begins with the rings).

## The ring sizer

`src/components/RingSizer.tsx` opens from a ring's window ("Find my size"), from the finder, the
menu, and by `https://minimalistjewellery.com/#ring-size`. Two ways, a few short steps each:

- *With a ring that fits you.* A page can't know how big a screen really is, so the visitor
  first lays a bank card on a frame and makes the frame as big as the card (they are all 85.60 ×
  53.98 mm), then lays the ring on a circle. The frame is always whole and in the middle: upright
  on a phone, lying on a laptop. Where a screen is too low for all of it, only its two sides are
  matched, and the text says so. It is made bigger or smaller on both sides at once, with
  the line or the two buttons (held down, they keep going).
- *With a strip of paper.* Phones too small for a card offer only this one.

The sizes are in `src/data/fit.ts`: US size 0 is 11.63 mm across inside, and every size is
0.8128 mm more. The size is remembered on the visitor's device and filled in on every ring; so is
how big their screen is.

## 360° and Video

Under the photo on every card are "360°" and "Video". They open the piece's window straight at
turning it, or at its video; a press anywhere else on the card opens the photos. In the window one
goes from the photos to the video and to 360° and back.

**360°, or "Turn it yourself"** (`src/components/Turntable.tsx`, `src/components/turner.ts`; also in
its own section of the home page, `https://minimalistjewellery.com/#films`). The piece follows the
finger or the mouse at once, because all its pictures are already on the device: it is not a film.
Each piece has one file in Shopify's Files, `turn-<code>.bin` (326 of them; **they must stay
there**), with small pictures of a whole turn in each gold and sharp ones for when it stands still. The browser
fetches only the part of the file with the chosen gold; `snippets/mj-turns.liquid` on the
`shopify` branch says which part that is. The files are made from the pieces' own films, which
show one slow, even turn of 20 seconds for each gold, beginning at the front, on white.

For new pieces, with the tools on the backup repository's `test-shop` branch
(`_work/turns/README.md` there): make the pictures from the films, join them to one file a piece,
upload those to Shopify's Files under the same names, and run `list.mjs`, which writes the new
pieces into `snippets/mj-turns.liquid`. A piece that isn't in that list has "Video" and no "360°".

**Video** (`src/components/PieceFilm.tsx`). A piece's film shows its golds one after another
(`spec.film`, see `THEME-NOTES.md` on `shopify`), so only the chosen gold's part plays, round and
round. Until the film shows that gold, the photo does, so the wrong gold is never seen. A slow
line gets Shopify's smaller copy. Silver shows white gold and says so. A gold that isn't in the film shows another one's part and
says that too.

## Windows

Everything that opens over the page shares `src/components/useWindow.ts`: the finder, the sizer,
a piece's window, the menu, the search, the bag and the saved pieces (the last two are a `Drawer`,
in `CartDrawer.tsx`). The focus goes into the window and back, Tab stays inside it, and Escape or an
Android phone's Back button closes only the one on top.

## Nothing lies on a photo

A necklace's chain runs right to the edge of its photo, so whatever lies on a photo cuts it. On a
card "New" and the heart have a line of their own above the photo; in a piece's window on a phone
the dots, "360°" and "Video" are under the photo (beside it on a short screen) and the cross is next
to it. Only "Quick view" slides over a photo, under the mouse.

## A piece's window

The window that opens on a piece (`src/components/QuickView.tsx`, styles under "Quick
view") always fits one screen: the name and price, the choices (metal, colour, carat weight,
ring size or length) and the Add to bag and wishlist buttons show together with no scrolling,
on every screen from small phones to large monitors. Phones get the whole screen: the photo at
the top to swipe through, with up to 44% of the height, then the choices, then the details in what
is left, where they scroll. Laptops get the photos on the left. After changing it, open every piece at phone, tablet and laptop sizes and check that
nothing is cut off, with the photos, with 360° and with the video. The finder and the ring sizer
follow the same rule: every question fits one screen, and only the list of pieces found scrolls.

The metal is asked for in two steps (`src/components/OptionPicker.tsx`): Silver, 10K, 14K or
18K, then the gold's colour. A window opens in 14K and in the gold its card shows, or on what
its link names (`?variant=…`), and a choice stays when another one changes. "Ask for the price"
puts all of them in the message.

## Shape pictures

The diamonds in "Find your piece", the menu, the stone-shape filter and "Discover" all come from
one image, `public/img/cuts.webp` (on the store: `assets/mj-cuts.webp`): twelve 128px
squares in a 4 × 3 grid, in the order listed in `src/components/DiamondIcon.tsx`. They are
computer renders made for this site from each cut's facet layout (not photos of the shop's
own stones); the step cuts (emerald, asscher, baguette, hexagon) are tipped 4° as a stone
sits in a real photo, which keeps their long steps from mirroring the camera as black
frames. They are made by `tools/render-diamonds.py` (Python 3 with numpy, scipy and
Pillow): `python tools/render-diamonds.py out/` writes each cut and `out/cuts.webp`, which
reproduces the current image exactly. To replace them, keep the same grid and order, and
copy the new file to both places.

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
passes their content to the app in `<template id="mj-native">`. The Contact page shows the
contact form (above), under any text that page has in Shopify admin.

## Publish a change

1. On `main`: `npm run build -- --base=./`
2. On the `shopify` branch (pull first — Shopify's theme editor commits there too), copy
   `dist/assets/index-*.js` over `assets/mj-app.js`, and rewrite `snippets/mj-style.liquid`
   as its first comment line followed by `<style>` + `dist/assets/index-*.css` + `</style>`.
   A picture changed in `public/img/` goes over its twin in `assets/` (`cuts.webp` →
   `mj-cuts.webp`, `cat.png` → `mj-cat.png`, `icon-96.png` → `mj-icon-96.png` and so on).
3. Commit and push `shopify`. Shopify picks it up within a minute.

## Speed

The site is built to stay quick on low-end phones and slow connections:
- Photos come from Shopify's image CDN at the width each screen needs (`srcset`), and the
  second "hover" photo is only fetched on devices with a mouse. Nor do the `:hover` styles count
  anywhere else, or they would stay after a tap: `hoverNeedsMouse` in `vite.config.ts` sees to it.
- The hero opens on a still from the client's films (one for upright screens, one for wide
  ones), preloaded by the theme with the same media query as `src/components/Hero.tsx`.
- The font is self-hosted and preloaded; the styles are inlined; the script loads from the
  top of the page.
- The theme writes the top of the page (offer banner, header and, on the home page, the
  hero still and text) into the HTML itself (`snippets/mj-shell.liquid`), so it appears
  before the script has arrived. `src/main.tsx` uses Preact's own `render()`, which takes
  those elements over as they are instead of drawing them again. Keep that snippet's
  markup identical to `src/components/Header.tsx` and `src/components/Hero.tsx`.
- The product catalogue (`window.MJ_FEED`) is asked for at the top of the page, in parts of
  100 pieces fetched side by side, so it never holds up the first paint.
- Films load only when they come near the screen, and stay paused (showing a still) on
  data-saver or very slow connections and for reduced-motion settings.
- Sections below the collection are drawn only when the visitor scrolls near them, so
  until then the browser only guesses their height. Links that jump to a section (the
  footer's, or `/#films` arriving from another page) go through `scrollToSection` in
  `src/store.tsx`, which draws them first so the jump lands on the right spot.

## Bag and checkout

- The bag and wishlist are kept in the shopper's browser (`localStorage`: pieces,
  quantities, the ring size and the metal they chose, nothing else about them), so they survive
  moving between pages and coming back from checkout. Pieces no longer for sale (or saved without the ring size or length
  they need) are dropped and quantities are capped at the stock when the page opens.
- Rings, bracelets, the bangle and necklaces ask for a ring size or length before they go
  in the bag; earrings don't. The lists are in `src/data/fit.ts`. It never changes the
  price, so it isn't a Shopify option: it goes to Shopify's cart with the piece as a line
  item property (e.g. "Ring size: US 6½"), which shows in the checkout and on the order.
  The same piece in two sizes is two lines.
- Checkout copies the bag into Shopify's cart (`/cart/clear.js`, then `/cart/add.js`) and
  only then opens Shopify's checkout. If that fails, the shopper stays on the bag and sees
  why (Shopify's own reason when it gives one, e.g. fewer pieces left in stock).
- Shopify empties its cart once an order is placed. When the shopper comes back after
  checkout and Shopify's cart is empty, the bag is emptied too.

## Security

- Payments only ever happen in Shopify's hosted checkout. The demo checkout and its card
  fields exist only in `npm run dev`; `import.meta.env.DEV` keeps them out of the build.
  After a build, `grep "Card number" dist/assets/*.js` must find nothing.
- Shopify's catalogue is read as data and rendered as text. The only HTML the app inserts
  is Shopify's own rendering of policy pages and admin-written pages (`src/native.ts`).
- Run `npm audit` before publishing; the build tools must show no known vulnerabilities.
  (`package.json` pins a fixed `node-html-parser` under the Preact build plugin until the
  plugin updates it; remove that override once `npm audit` stays clean without it.)
- The theme side's rules are in `THEME-NOTES.md` on the `shopify` branch.
