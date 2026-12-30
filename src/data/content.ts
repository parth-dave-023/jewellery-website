import {
  METALS,
  PRODUCTS,
  SHAPES,
  TYPES,
  byHandle,
  countCards,
  hasPurities,
  listed,
  metalsOf,
  puritiesIn,
  toCards,
  type Filters,
  type Product,
  type ProductType,
} from './products'

/* Every picture on the page is a piece from the store. Each slot names the pieces it
   would like to show, best first: a Shopify handle, or the code a new piece's handle
   ends with (MJR2605386). It shows the first one that is in the store, and if none is,
   another piece that fits. The picks are of different kinds of piece, so no picture comes
   twice down the page. Every picture is in the metal chosen for the whole shop (seenIn), or
   in the one the piece has in the mix: for these pieces that is set in SEEN_IN (curation.ts).

   The new collection's picks come first; the ones after them are the first collection's
   (photos on blue), for when its pieces are back on the site. */

const pickPiece = (handles: string[], fits: (p: Product) => boolean = () => true): Product | undefined =>
  handles.map(byHandle).find((p): p is Product => !!p && p.images.length > 0 && fits(p)) ??
  PRODUCTS.find((p) => p.images.length > 0 && fits(p))

/* ---------------- Shop by category ---------------- */

export interface CategoryTile {
  type: ProductType
  count: number
  /** The piece in its picture, worn. */
  piece: Product
  /** The piece beside the category's name in the menu. */
  menuPiece: Product
}

const CATEGORY_PICKS: Partial<Record<ProductType, string[]>> = {
  Bracelets: ['MJB2605124', 'tennis-bracelet-white-gold-5-06-ct'],
  Necklaces: ['MJN2605192', 'pear-cut-y-necklace-peach-drop'],
  Earrings: ['MJE2605119', 'blue-heart-halo-stud-earrings'],
  Rings: ['MJR2605386', 'green-stone-eternity-band'],
}

/** The piece that stands for a category in the menu. It is shown very small there, so the plainest ones read best. */
const MENU_PICKS: Partial<Record<ProductType, string[]>> = {
  Bracelets: ['MJB2605122'],
  Necklaces: ['MJN2605146'],
  Earrings: ['MJE2605199'],
  Rings: ['MJR2605069'],
}

export const CATEGORY_TILES: CategoryTile[] = TYPES.flatMap((type) => {
  const piece = pickPiece(CATEGORY_PICKS[type] ?? [], (p) => p.type === type)
  if (!piece) return []
  const count = countCards(PRODUCTS.filter((p) => p.type === type))
  return [{ type, count, piece, menuPiece: pickPiece(MENU_PICKS[type] ?? [], (p) => p.type === type) ?? piece }]
})

/* ---------------- Ask us ---------------- */

/** The photo beside the "Ask us" note. */
export const ASK_PIECE = pickPiece(['MJR2605184', 'emerald-cut-statement-necklace', 'pear-cut-y-necklace-peach-drop'])

/* ---------------- Collections (curated edits) ---------------- */

export interface Edit {
  id: string
  title: string
  blurb: string
  /** The piece in its picture. */
  piece: Product
  filters: Partial<Filters>
  count: number
}

const FANCY_SHAPES = SHAPES.filter((s) => s !== 'Round')

const EDIT_LIST: { id: string; title: string; blurb: string; filters: Partial<Filters>; pick: string[] }[] = [
  {
    id: 'tennis',
    title: 'Tennis lines',
    blurb: 'One unbroken line of stones, for the wrist or the neck.',
    filters: { styles: ['Tennis'] },
    pick: ['MJB2605176', 'tennis-necklace-white-gold-11-01-ct'],
  },
  {
    id: 'solitaire',
    title: 'Solitaires',
    blurb: 'A single stone with nothing beside it, on a band or a fine chain.',
    filters: { styles: ['Solitaire'] },
    pick: ['MJR2605150'],
  },
  {
    id: 'fancy',
    title: 'Fancy shapes',
    blurb: 'Oval, pear, marquise, heart — every cut that isn’t round.',
    filters: { shapes: FANCY_SHAPES },
    pick: ['MJE2607031', 'cushion-cut-stud-earrings'],
  },
  {
    id: 'charms',
    title: 'Little figures and crosses',
    blurb: 'A key, a paw print, a dragonfly, a cross — small pieces with a story.',
    filters: { styles: ['Motif', 'Cross'] },
    pick: ['MJN2606022'],
  },
  {
    id: 'statement',
    title: 'Statement pieces',
    blurb: 'Mixed cuts, drops and bangles that carry an outfit on their own.',
    filters: { styles: ['Statement', 'Bangle'] },
    pick: ['baguette-bangle-pair-yellow-gold'],
  },
]

const matches = (p: Product, f: Partial<Filters>) =>
  (!f.styles?.length || (p.style !== undefined && f.styles.includes(p.style))) &&
  (!f.shapes?.length || p.shapes.some((s) => f.shapes!.includes(s)))

/** The first four edits that have pieces in the catalogue. Each one's photo is a different kind of piece. */
export const EDITS: Edit[] = EDIT_LIST.flatMap(({ pick, ...edit }) => {
  if (edit.id === 'fancy' && FANCY_SHAPES.length === 0) return []
  const count = countCards(PRODUCTS.filter((p) => matches(p, edit.filters)))
  const piece = pickPiece(pick, (p) => matches(p, edit.filters))
  return piece && count ? [{ ...edit, piece, count }] : []
}).slice(0, 4)

/* ---------------- Turn it yourself ---------------- */

/**
 * The pieces to turn by hand on the home page: one of each kind, in this order, or else
 * the first that can be turned.
 */
export const TURN_PIECES: Product[] = (() => {
  const picked = ['MJR2605394', 'MJN2605063', 'MJE2605103', 'MJB2606031'].map(byHandle)
  const rest = toCards(PRODUCTS).map((c) => c.product)
  return [...new Set([...picked, ...rest])].filter((p): p is Product => !!p?.turn).slice(0, 4)
})()

/* ---------------- How we list a piece ---------------- */

/** A piece with several kinds of stone, shown as the worked example. */
export const SPEC_EXAMPLE = pickPiece(
  ['MJN2605195', 'emerald-cut-tennis-bracelet-white-gold-35-05-ct'],
  (p) => p.carat !== undefined && p.stoneDetail !== undefined && p.metals.length > 0,
)

/** The gold purities to choose from, once every piece offers them (10K, 14K, 18K). */
const PURITIES = PRODUCTS.every((p) => hasPurities(p) || p.metals[0] === 'Silver') ? puritiesIn(PRODUCTS) : []

/** What every piece comes in, when that is the same for all of them. Said wherever pieces are shown in one metal of the many. */
export const EVERY_METAL: string | undefined = (() => {
  const golds = METALS.filter((m) => m.endsWith('Gold'))
  const all = PRODUCTS.every((p) => metalsOf(p).length === METALS.length)
  if (!PURITIES.length || golds.length < 2 || !all) return undefined
  const colours = listed(golds.map((m) => m.replace(' Gold', '').toLowerCase()), 'and')
  return `${METALS.includes('Silver') ? 'silver and in ' : ''}${listed(PURITIES, 'and')} ${colours} gold`
})()

/** The words in our names and lists that not everyone knows. */
export const GLOSSARY: { term: string; meaning: string }[] = [
  { term: 'ct', meaning: 'Carat: what all the stones weigh together. 1 ct is 0.2 g.' },
  ...(PURITIES.includes('14K')
    ? [{ term: '14K', meaning: 'Karat: how much of the metal is pure gold. 41.7% in 10K, 58.5% in 14K, 75% in 18K.' }]
    : []),
  { term: 'Pavé', meaning: 'Small stones set close together, so the gold between them almost disappears.' },
  { term: 'Halo', meaning: 'A ring of small stones around the centre one.' },
  { term: 'Bezel', meaning: 'A rim of gold that holds a stone all the way round.' },
  { term: 'Toi et moi', meaning: 'Two stones side by side: French for “you and me”.' },
]

/* ---------------- FAQ ---------------- */

export interface Faq {
  q: string
  a: string
}

export const FAQS: Faq[] = [
  // Only while some pieces have no price yet.
  ...(PRODUCTS.some((p) => !(p.price > 0))
    ? [
        {
          q: 'What does “Price on request” mean?',
          a: 'We are still setting our prices. Open the piece, choose your metal and size, and press “Ask for the price”. We will email it to you.',
        },
      ]
    : []),
  PURITIES.length
    ? {
        q: 'Which metals can I choose?',
        a: METALS.includes('Silver')
          ? `Sterling silver, or ${listed(PURITIES)} gold in white, yellow or rose. Choose one on the piece and its photos change to that gold. For silver, the photos show the piece in white gold.`
          : `${listed(PURITIES)} gold, in white, yellow or rose. Choose one on the piece and its photos change to that gold.`,
      }
    : {
        q: 'Which golds can I choose?',
        a: 'White, yellow or rose gold. Choose one on the piece and its photos change to that gold. If you have a purity in mind, such as 14K or 18K, tell us when you write.',
      },
  {
    q: 'What is total carat weight?',
    a: 'The weight of all the stones in the piece together. One carat is 0.2 grams, so 5 ct of stones weigh one gram.',
  },
  {
    q: 'Are the diamonds lab-grown?',
    a: 'Where a piece’s details name its stones as lab-grown, that is what they are. For any piece without that line, ask us and we will confirm before you order.',
  },
  ...(TYPES.includes('Rings')
    ? [
        {
          q: 'How do I find my ring size?',
          a: 'Open any ring and press “Find my size”. Lay a ring that fits you on the screen, or measure a strip of paper, and it tells you your US size.',
        },
      ]
    : []),
  {
    q: 'Can I see a piece in more detail?',
    a: 'Open it for more photos and its video. With 360° you can turn the piece by hand and look at every side. If you would like a measurement, ask us.',
  },
  {
    q: 'Can you make something custom?',
    a: 'Tell us what you have in mind — a different metal, a length, a stone — and we will tell you what is possible.',
  },
]
