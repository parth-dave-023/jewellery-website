import {
  NEW_ARRIVALS,
  PRODUCTS,
  SHAPES,
  TYPES,
  byHandle,
  countCards,
  type Filters,
  type Product,
  type ProductType,
} from './products'

/* Every picture on the page is a real piece from the store. Each slot names the
   piece it would like to show (by Shopify handle); if that piece is ever removed,
   the slot quietly falls back to another piece that fits. Shot 0 is the piece's
   lead photo (curation.ts). The slots are chosen so the photos on show are all laid
   flat on the same dark teal, of different kinds of piece, and none of them on the
   navy necklace stand (those only appear on hover and inside a piece's window). */

export interface Photo {
  src: string
  /** The piece shown — used as alt text and caption. */
  alt: string
  productId: string
}

const pickPiece = (handles: string[], fits: (p: Product) => boolean = () => true): Product | undefined =>
  handles.map(byHandle).find((p): p is Product => !!p && p.images.length > 0 && fits(p)) ??
  PRODUCTS.find((p) => p.images.length > 0 && fits(p))

const photoOf = (p: Product | undefined, shot = 0): Photo | undefined =>
  p && p.images.length ? { src: p.images[Math.min(shot, p.images.length - 1)], alt: p.name, productId: p.id } : undefined

/* ---------------- Shop by category ---------------- */

export interface CategoryTile {
  type: ProductType
  count: number
  photo: Photo
  /** Second angle, shown on hover. */
  alt?: Photo
}

const CATEGORY_PICKS: Partial<Record<ProductType, [handle: string, shot: number]>> = {
  Bracelets: ['tennis-bracelet-white-gold-5-06-ct', 0],
  Necklaces: ['pear-cut-y-necklace-peach-drop', 0],
  Earrings: ['blue-heart-halo-stud-earrings', 0],
  Rings: ['green-stone-eternity-band', 0],
}

export const CATEGORY_TILES: CategoryTile[] = TYPES.flatMap((type) => {
  const [handle, shot] = CATEGORY_PICKS[type] ?? ['', 0]
  const piece = pickPiece([handle], (p) => p.type === type)
  const photo = photoOf(piece, shot)
  if (!photo) return []
  return [{ type, count: countCards(PRODUCTS.filter((p) => p.type === type)), photo, alt: photoOf(piece, shot + 1) }]
})

/* ---------------- Ask us ---------------- */

/** The photo beside the "Ask us" note. */
export const ASK_PIECE = pickPiece(['emerald-cut-statement-necklace', 'pear-cut-y-necklace-peach-drop'])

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

const EDIT_LIST: { id: string; title: string; blurb: string; filters: Partial<Filters>; pick: [string, number] }[] = [
  {
    id: 'tennis',
    title: 'Tennis lines',
    blurb: 'One unbroken line of stones — fine and petite, or emerald cuts end to end.',
    filters: { styles: ['Tennis'] },
    pick: ['tennis-necklace-white-gold-11-01-ct', 0],
  },
  {
    id: 'emerald',
    title: 'Emerald cuts',
    blurb: 'Step-cut stones that flash in long, clean planes rather than sparkle.',
    filters: { shapes: ['Emerald'] },
    pick: ['east-west-emerald-cut-stacking-bands', 0],
  },
  {
    id: 'fancy',
    title: 'Fancy shapes',
    blurb: 'Pear, marquise, hexagon, heart — every cut that isn’t round.',
    filters: { shapes: FANCY_SHAPES },
    pick: ['cushion-cut-stud-earrings', 0],
  },
  {
    id: 'statement',
    title: 'Statement pieces',
    blurb: 'Mixed cuts, drops and bangles that carry an outfit on their own.',
    filters: { styles: ['Statement', 'Bangle'] },
    pick: ['baguette-bangle-pair-yellow-gold', 0],
  },
]

const matches = (p: Product, f: Partial<Filters>) =>
  (!f.styles?.length || (p.style !== undefined && f.styles.includes(p.style))) &&
  (!f.shapes?.length || p.shapes.some((s) => f.shapes!.includes(s)))

/** Only edits that actually have pieces in the catalogue are shown. Each one's photo is a different kind of piece. */
export const EDITS: Edit[] = EDIT_LIST.flatMap(({ pick, ...edit }) => {
  if (edit.id === 'fancy' && FANCY_SHAPES.length === 0) return []
  const count = countCards(PRODUCTS.filter((p) => matches(p, edit.filters)))
  const photo = photoOf(pickPiece([pick[0]], (p) => matches(p, edit.filters)), pick[1])
  return photo && count ? [{ ...edit, photo, count }] : []
})

/* ---------------- In motion ---------------- */

/**
 * Pieces shown on film, in this order; falls back to any filmed pieces. These four
 * turn the same way on the same turntable against the same light teal, so the row
 * moves as one: two bracelets and two rings of different cuts, metals and stone
 * colours. (The earring and necklace films swing back and forth instead, and the
 * necklaces are filmed on the navy stand, so they would break the row.)
 */
export const IN_MOTION: Product[] = (() => {
  const wanted = [
    'yellow-radiant-white-oval-bracelet',
    'round-claw-set-eternity-band',
    'pear-cut-tennis-bracelet',
    'green-stone-eternity-band',
  ]
    .map(byHandle)
    .filter((p): p is Product => !!p?.video)
  const extra = [...NEW_ARRIVALS, ...PRODUCTS].filter((p) => p.video && !wanted.includes(p))
  return [...wanted, ...extra].slice(0, 4)
})()

/* ---------------- How we list a piece ---------------- */

/** A piece with a full spec sheet, shown as the worked example. */
export const SPEC_EXAMPLE = pickPiece(
  ['emerald-cut-tennis-bracelet-white-gold-35-05-ct'],
  (p) => p.carat !== undefined && p.metalWeight !== undefined && p.metals.length > 0,
)

export const GLOSSARY: { term: string; meaning: string }[] = [
  { term: '14K', meaning: '58.5% pure gold, alloyed for strength.' },
  { term: '18K', meaning: '75% pure gold — richer in colour, a little softer.' },
  { term: '925', meaning: 'Sterling silver: 92.5% pure silver.' },
  { term: 'ct', meaning: 'Carat, a unit of weight. 1 ct = 0.2 g, totalled across every stone.' },
  { term: 'CVD · HPHT', meaning: 'The two methods used to grow lab-grown diamonds.' },
]

/* ---------------- FAQ ---------------- */

export interface Faq {
  q: string
  a: string
}

export const FAQS: Faq[] = [
  {
    q: 'What does “Price on request” mean?',
    a: 'We are still setting prices for some pieces. Write to us about any piece and we will send you its price.',
  },
  {
    q: 'Are the diamonds lab-grown?',
    a: 'Minimalist Jewellery works with lab-grown diamonds. Where a piece’s grading sheet names the growing method (CVD or HPHT), its details show it. For coloured stones, or any piece without that detail, ask us and we will confirm.',
  },
  {
    q: 'What do 14K, 18K and 925 mean?',
    a: 'They describe purity. 14K gold is 58.5% pure gold and 18K is 75%; 925 sterling silver is 92.5% pure silver. The rest is alloy, which makes the metal harder-wearing.',
  },
  {
    q: 'What is total carat weight?',
    a: 'The combined weight of every stone in the piece. One carat is 0.2 grams, so a 5 ct tennis bracelet carries one gram of stones spread along its length.',
  },
  {
    q: 'Can I see a piece in more detail?',
    a: 'Open any piece for three photographs and, for most of them, a short film. If you would like another angle or a measurement, ask us.',
  },
  {
    q: 'Can you make something custom?',
    a: 'Tell us what you have in mind — a different metal, a length, a stone — and we will tell you what is possible.',
  },
]
