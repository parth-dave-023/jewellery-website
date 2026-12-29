import {
  METALS,
  NEW_ARRIVALS,
  PRODUCTS,
  SHAPES,
  TYPES,
  byHandle,
  countCards,
  hasPurities,
  listed,
  puritiesIn,
  wornPhoto,
  type Filters,
  type Product,
  type ProductType,
} from './products'

/* Every picture on the page is a piece from the store. Each slot names the pieces it
   would like to show, best first: a Shopify handle, or the code a new piece's handle
   ends with (MJR2605386; "MJR2605386~rose-gold" is that piece in rose gold). It shows
   the first one that is in the store, and if none is, another piece that fits. The
   picks are of different kinds of piece, so no picture comes twice down the page.

   The new collection's picks come first; the ones after them are the first collection's
   (photos on blue), for when its pieces are back on the site. */

export interface Photo {
  src: string
  /** The piece shown — used as alt text and caption. */
  alt: string
  productId: string
}

const pickPiece = (handles: string[], fits: (p: Product) => boolean = () => true): Product | undefined =>
  handles.map(byHandle).find((p): p is Product => !!p && p.images.length > 0 && fits(p)) ??
  PRODUCTS.find((p) => p.images.length > 0 && fits(p))

const photoOf = (p: Product | undefined, src = p?.images[0]): Photo | undefined =>
  p && src ? { src, alt: p.name, productId: p.id } : undefined

/* ---------------- Shop by category ---------------- */

export interface CategoryTile {
  type: ProductType
  count: number
  /** The piece beside the category's name in the menu. */
  menuPiece: Product
  /** The piece worn, or its front photo when there is no worn one. */
  photo: Photo
  /** The photo shown on hover: the front, or a second angle. */
  alt?: Photo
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
  const worn = piece && wornPhoto(piece)
  const photo = photoOf(piece, worn)
  if (!piece || !photo) return []
  const count = countCards(PRODUCTS.filter((p) => p.type === type))
  return [{ type, count, menuPiece: pickPiece(MENU_PICKS[type] ?? [], (p) => p.type === type) ?? piece, photo, alt: photoOf(piece, piece.images.find((u) => u !== photo.src)) }]
})

/* ---------------- Ask us ---------------- */

/** The photo beside the "Ask us" note. */
export const ASK_PIECE = pickPiece(['MJR2605184', 'emerald-cut-statement-necklace', 'pear-cut-y-necklace-peach-drop'])

/* ---------------- Collections (curated edits) ---------------- */

export interface Edit {
  id: string
  title: string
  blurb: string
  photo: Photo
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
  const photo = photoOf(pickPiece(pick, (p) => matches(p, edit.filters)))
  return photo && count ? [{ ...edit, photo, count }] : []
}).slice(0, 4)

/* ---------------- In motion ---------------- */

/**
 * Pieces shown on film, in this order; falls back to any filmed pieces. All the films in
 * the row should turn the same way against the same tone, so that it moves as one while
 * the pieces differ. The new collection's films all do: these are one of each kind, in
 * white, yellow and rose gold. The other four are the first collection's: the bracelets
 * and rings filmed on its light teal turntable (its earring and necklace films swing back
 * and forth instead).
 */
export const IN_MOTION: Product[] = (() => {
  const wanted = [
    'MJR2605394',
    'MJB2606031~yellow-gold',
    'MJE2605103~rose-gold',
    'MJN2605063',
    'yellow-radiant-white-oval-bracelet',
    'round-claw-set-eternity-band',
    'pear-cut-tennis-bracelet',
    'green-stone-eternity-band',
  ]
    .map(byHandle)
    .filter((p): p is Product => !!p?.video)
  // Filling up: one film per design, whatever gold it comes in.
  const designs = new Set(wanted.map((p) => p.group ?? p.id))
  const extra = [...NEW_ARRIVALS, ...PRODUCTS].filter((p) => {
    const design = p.group ?? p.id
    return !!p.video && !designs.has(design) && !!designs.add(design)
  })
  return [...wanted, ...extra].slice(0, 4)
})()

/* ---------------- How we list a piece ---------------- */

/** A piece with several kinds of stone, shown as the worked example. */
export const SPEC_EXAMPLE = pickPiece(
  ['MJN2605195', 'emerald-cut-tennis-bracelet-white-gold-35-05-ct'],
  (p) => p.carat !== undefined && p.stoneDetail !== undefined && p.metals.length > 0,
)

/** The gold purities to choose from, once every piece offers them (10K, 14K, 18K). */
const PURITIES = PRODUCTS.every((p) => hasPurities(p) || p.metals[0] === 'Silver') ? puritiesIn(PRODUCTS) : []

/** The words in our names and lists that not everyone knows. */
export const GLOSSARY: { term: string; meaning: string }[] = [
  { term: 'ct', meaning: 'Carat, a unit of weight. 1 ct = 0.2 g, totalled across every stone.' },
  ...(PURITIES.includes('14K')
    ? [{ term: '14K', meaning: 'Karat, how pure the gold is, out of 24: 10K is 41.7% gold, 14K is 58.5%, 18K is 75%.' }]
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
          a: 'We are still setting our prices. Choose the metal, the carat weight and your size, press “Ask for the price”, and we will send it to you.',
        },
      ]
    : []),
  PURITIES.length
    ? {
        q: 'Which metals can I choose?',
        a: METALS.includes('Silver')
          ? `${listed(PURITIES)} gold, in white, yellow or rose, or sterling silver. Pick one on the piece: its photos and film change with the gold’s colour, and silver is shown in white gold.`
          : `${listed(PURITIES)} gold, in white, yellow or rose. Pick one on the piece: its photos and film change with the colour.`,
      }
    : {
        q: 'Which golds can I choose?',
        a: 'White, yellow or rose gold. Pick one on the piece and its photos and film change with it. If you have a purity in mind, such as 14K or 18K, tell us when you write.',
      },
  {
    q: 'What is total carat weight?',
    a: 'The combined weight of every stone in the piece. One carat is 0.2 grams, so a 5 ct tennis bracelet carries one gram of stones spread along its length.',
  },
  {
    q: 'Are the diamonds lab-grown?',
    a: 'Where a piece’s details name its stones as lab-grown, that is what they are. For any piece without that line, ask us and we will confirm before you order.',
  },
  {
    q: 'Can I see a piece in more detail?',
    a: 'Open any piece to see it from every side, worn, and for most of them on film. If you would like another angle or a measurement, ask us.',
  },
  {
    q: 'Can you make something custom?',
    a: 'Tell us what you have in mind — a different metal, a length, a stone — and we will tell you what is possible.',
  },
]
