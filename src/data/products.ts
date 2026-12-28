import { isShopify, loadCatalog, toProducts } from '../shopify'
import { DISPLAY_ORDER, DUPLICATES, GROUPS, LEAD_PHOTO, type DesignGroup } from './curation'
import { previewProducts } from './previewCatalog'

export type ProductType = 'Rings' | 'Necklaces' | 'Earrings' | 'Bracelets' | 'Pendants'
export type Shape =
  | 'Round' | 'Oval' | 'Emerald' | 'Princess' | 'Pear' | 'Marquise'
  | 'Cushion' | 'Asscher' | 'Radiant' | 'Hexagon' | 'Baguette' | 'Heart'
export type Metal = 'Yellow Gold' | 'White Gold' | 'Rose Gold' | 'Platinum' | 'Silver'
export type Style =
  | 'Tennis' | 'Statement' | 'Halo' | 'Pave' | 'Solitaire'
  | 'Eternity' | 'Bangle' | 'Minimalist' | 'Three-Stone' | 'Cluster' | 'Drop'
export type CaratBucket = 'under2' | '2to10' | '10to20' | '20plus'

/** One purchasable option of a piece (e.g. a hoop diameter or a metal). */
export interface Variant {
  /** Shopify variant id. */
  id: number
  label: string
  price: number
  available: boolean
  /** Units in stock, when Shopify tracks stock for it. */
  max?: number
}

export interface ProductVideo {
  sources: { src: string; type: string }[]
  poster?: string
}

export interface Product {
  id: string
  name: string
  /* Facts about the piece. Each one is optional: whatever isn't filled in on
     the Shopify product is left off the page rather than guessed. */
  type?: ProductType
  /** Every stone shape in the piece, main one first. */
  shapes: Shape[]
  /** Usually one; several when the piece is offered in more than one metal. */
  metals: Metal[]
  /** The metals are combined in the one piece (e.g. rose and white gold), not alternatives. */
  twoTone?: boolean
  /** e.g. 14K, 18K, 925. */
  purity?: string
  /** e.g. "Lab-grown diamond (CVD)". Only set when confirmed. */
  stone?: string
  /** Count, cut and size of the stones, e.g. "71 round stones, 2.3 mm". */
  stoneDetail?: string
  /** Total carat weight. */
  carat?: number
  /** Net metal weight in grams. */
  metalWeight?: number
  style?: Style
  /** Lowest price across the piece's options. 0 = not priced yet. */
  price: number
  /** Priced and in stock in Shopify, so it can go in the bag. */
  available: boolean
  /** Units in stock of the default option, when Shopify tracks stock for it. */
  max?: number
  tag?: 'New' | 'Bestseller'
  /** Studio photography (square). The first image is the card/hero shot. */
  images: string[]
  video?: ProductVideo
  blurb?: string
  /** Shopify variant id of the default option. */
  variantId?: number
  /** Set only when the piece comes in more than one option (e.g. Size, Metal). */
  optionName?: string
  variants?: Variant[]
  /** The name of its design, when Shopify gives one (spec.design): pieces with the same name share a card. */
  design?: string
  /** The design it belongs to when the same piece is also sold in other sizes or metals (see designsIn). */
  group?: string
}

const ALL_TYPES: ProductType[] = ['Bracelets', 'Necklaces', 'Earrings', 'Rings', 'Pendants']
const ALL_SHAPES: Shape[] = ['Round', 'Oval', 'Emerald', 'Princess', 'Pear', 'Marquise', 'Cushion', 'Asscher', 'Radiant', 'Hexagon', 'Baguette', 'Heart']
const ALL_METALS: Metal[] = ['White Gold', 'Yellow Gold', 'Rose Gold', 'Platinum', 'Silver']

/** A photo's file name without its folder, extension or CDN settings. */
const fileName = (url: string): string => (url.split('?')[0].split('/').pop() ?? '').replace(/\.[a-z0-9]+$/i, '')

/** The piece with its lead photo (curation.ts) moved to the front, when it has one. */
const withLeadPhoto = (p: Product): Product => {
  const lead = LEAD_PHOTO[p.id]
  const i = lead ? p.images.findIndex((u) => fileName(u) === lead) : -1
  return i > 0 ? { ...p, images: [p.images[i], ...p.images.filter((_, k) => k !== i)] } : p
}

/**
 * The design each piece belongs to, for designs with at least two pieces in the store:
 * the groups listed in curation.ts, plus every piece that names its design in Shopify
 * (spec.design), so a new size or metal needs no change here. A design is offered by
 * metal and carat weight, so a piece with the same two as another one of its design
 * keeps a card of its own: the choices couldn't tell them apart.
 */
const designsIn = (list: Product[]): Map<string, string> => {
  const byId = new Map(list.map((p) => [p.id, p]))
  const designs = new Map(GROUPS.map((g) => [g.id, g.members.flatMap((h) => byId.get(h) ?? [])]))
  const listed = new Set([...designs.values()].flat())
  for (const p of list) {
    if (!p.design || listed.has(p)) continue
    const name = p.design.toLowerCase()
    const id = GROUPS.find((g) => g.name.toLowerCase() === name)?.id ?? `${p.type} ${name}`
    const others = designs.get(id) ?? []
    const taken = others.some((o) => o.metals.join() === p.metals.join() && o.carat === p.carat)
    if (!taken) designs.set(id, [...others, p])
  }
  return new Map([...designs].flatMap(([id, pieces]) => (pieces.length > 1 ? pieces.map((p) => [p.id, id] as const) : [])))
}

/**
 * The shop's arrangement of the catalogue (curation.ts): by category, then in the
 * curated order; each piece leads with its matching photo; duplicate listings are
 * left out; and pieces that are one design in several sizes or metals are marked
 * as such.
 */
const arrange = (list: Product[]): Product[] => {
  const present = new Set(list.map((p) => p.id))
  const kept = list.filter((p) => !(DUPLICATES[p.id] && present.has(DUPLICATES[p.id])))
  const groupOf = designsIn(kept)
  const rank = new Map<string, number>()
  for (const entry of DISPLAY_ORDER) {
    const g = GROUPS.find((x) => x.id === entry)
    for (const h of g ? g.members : [entry]) if (!rank.has(h)) rank.set(h, rank.size)
  }
  const typeRank = (p: Product) => (p.type ? ALL_TYPES.indexOf(p.type) : ALL_TYPES.length)
  return kept
    .map((p, n) => ({ p, n }))
    .sort(
      (a, b) =>
        typeRank(a.p) - typeRank(b.p) ||
        (rank.get(a.p.id) ?? Infinity) - (rank.get(b.p.id) ?? Infinity) ||
        a.n - b.n,
    )
    .map(({ p }) => {
      const group = groupOf.get(p.id)
      const shown = withLeadPhoto(p)
      return group ? { ...shown, group } : shown
    })
}

/**
 * The catalogue. On the store it is whatever Shopify has published, however many
 * pieces that is; in local dev it is a snapshot of that catalogue. Nothing is ever
 * hard-coded into the production build. Arranged for display by curation.ts.
 *
 * The `await` holds the whole app back until every piece is here, so everything
 * below (and in the other files) can treat the list as complete. Meanwhile the
 * visitor sees the top of the page, which the theme writes into the HTML.
 */
export const PRODUCTS: Product[] = arrange(
  isShopify ? await loadCatalog() : import.meta.env.DEV ? toProducts(previewProducts()) : [],
)

/* ---------------- Designs in several sizes or metals ---------------- */

const GROUP_BY_ID = new Map<string, DesignGroup>(GROUPS.map((g) => [g.id, g]))

/** Metal first (white, yellow, rose, platinum, silver), then carat weight, smallest first. */
const optionOrder = (a: Product, b: Product): number => {
  const metal = (p: Product) => (p.metals.length ? ALL_METALS.indexOf(p.metals[0]) : ALL_METALS.length)
  return metal(a) - metal(b) || (a.carat ?? 0) - (b.carat ?? 0)
}

/** Every size and metal a design comes in, in option order (just the piece itself when it has none). */
export const optionsOf = (p: Product): Product[] =>
  p.group ? PRODUCTS.filter((x) => x.group === p.group).sort(optionOrder) : [p]

/** The design's name for grouped pieces (e.g. "Tennis Necklace"), else the piece's own. */
export const displayName = (p: Product): string => (p.group && (GROUP_BY_ID.get(p.group)?.name ?? p.design)) || p.name

/** A product link to a duplicate listing opens the piece it duplicates. */
export const resolveHandle = (handle: string): string => DUPLICATES[handle] ?? handle

/**
 * One card on the page: a piece, or a design shown once with its other sizes and
 * metals as options. `product` is the option shown first: the first one, in the
 * group's order of preference, that is in the list given — or, with `keepListOrder`
 * (a sort by price or carat), the one that put the card where it is.
 */
export interface Card {
  key: string
  product: Product
  /** The options in the list given, in option order (just `product` for a single piece). */
  options: Product[]
}

export const toCards = (list: Product[], keepListOrder = false): Card[] => {
  const cards: Card[] = []
  const grouped = new Map<string, Card>()
  for (const p of list) {
    const card = p.group ? grouped.get(p.group) : undefined
    if (card) {
      card.options.push(p)
      continue
    }
    const fresh = { key: p.group ?? p.id, product: p, options: [p] }
    if (p.group) grouped.set(p.group, fresh)
    cards.push(fresh)
  }
  for (const card of grouped.values()) {
    const pref = GROUP_BY_ID.get(card.key)?.members ?? []
    const rankOf = (x: Product) => (pref.includes(x.id) ? pref.indexOf(x.id) : pref.length)
    if (!keepListOrder) card.product = card.options.reduce((best, x) => (rankOf(x) < rankOf(best) ? x : best))
    card.options.sort(optionOrder)
  }
  return cards
}

/** How many cards a list of pieces makes (a design in several sizes counts once). */
export const countCards = (list: Product[]): number => new Set(list.map((p) => p.group ?? p.id)).size
const ALL_STYLES: Style[] = ['Tennis', 'Statement', 'Halo', 'Pave', 'Solitaire', 'Eternity', 'Bangle', 'Minimalist', 'Three-Stone', 'Cluster', 'Drop']
const ALL_CARAT_BUCKETS: { value: CaratBucket; label: string }[] = [
  { value: 'under2', label: 'Under 2 ct' },
  { value: '2to10', label: '2 – 10 ct' },
  { value: '10to20', label: '10 – 20 ct' },
  { value: '20plus', label: '20 ct +' },
]

export const caratBucket = (c: number): CaratBucket => {
  if (c < 2) return 'under2'
  if (c < 10) return '2to10'
  if (c < 20) return '10to20'
  return '20plus'
}

/* Filter options are limited to what the catalogue actually contains, so no
   filter ever leads to an empty shelf. */
export const TYPES = ALL_TYPES.filter((v) => PRODUCTS.some((p) => p.type === v))
export const SHAPES = ALL_SHAPES.filter((v) => PRODUCTS.some((p) => p.shapes.includes(v)))
export const METALS = ALL_METALS.filter((v) => PRODUCTS.some((p) => p.metals.includes(v)))
export const STYLES = ALL_STYLES.filter((v) => PRODUCTS.some((p) => p.style === v))
export const CARAT_BUCKETS = ALL_CARAT_BUCKETS.filter((b) =>
  PRODUCTS.some((p) => p.carat !== undefined && caratBucket(p.carat) === b.value),
)

/** Pieces marked New in Shopify, in display order. */
export const NEW_ARRIVALS = PRODUCTS.filter((p) => p.tag === 'New')

/* The price slider spans the real price range; it is hidden until at least two
   different prices exist. */
const PRICES = PRODUCTS.map((p) => p.price).filter((n) => n > 0)
const TOP_PRICE = Math.max(0, ...PRICES)
export const PRICE_STEP = TOP_PRICE <= 2000 ? 50 : TOP_PRICE <= 10000 ? 100 : TOP_PRICE <= 50000 ? 500 : 1000
const stepUp = (n: number) => Math.ceil(n / PRICE_STEP) * PRICE_STEP
export const PRICE_CAP = stepUp(TOP_PRICE)
export const PRICE_MIN = PRICES.length ? stepUp(Math.min(...PRICES)) : 0
export const HAS_PRICE_RANGE = PRICE_CAP > PRICE_MIN
export const HAS_PRICES = PRICES.length > 0
export const HAS_CARATS = CARAT_BUCKETS.length > 0
export const TAX_RATE = 0.03

export const formatPrice = (n: number) =>
  '$' + n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })

/** What to show where a price goes: the price, "From …" across options, or a note when unpriced. */
export const priceLabel = (p: Product): string => {
  if (p.price <= 0) return 'Price on request'
  const varies = !!p.variants?.some((v) => v.price > 0 && v.price !== p.price)
  return (varies ? 'From ' : '') + formatPrice(p.price)
}

/** A piece (or one of its options) can go in the bag only once Shopify has a price and stock for it. */
export const canBuy = (p: Product, v?: Variant): boolean =>
  v ? v.available && v.price > 0 : p.available && p.price > 0

export const SINGULAR: Record<ProductType, string> = {
  Rings: 'Ring',
  Necklaces: 'Necklace',
  Earrings: 'Earrings',
  Bracelets: 'Bracelet',
  Pendants: 'Pendant',
}

/** "14K White Gold", "Sterling Silver", "14K White or Yellow Gold", "14K Rose & White Gold" — or nothing when unknown. */
export const metalLabel = (p: Product): string | undefined => {
  if (!p.metals.length) return undefined
  if (p.metals.length === 1 && p.metals[0] === 'Silver') return 'Sterling Silver'
  const golds = p.metals.filter((m) => m.endsWith('Gold'))
  const joiner = p.twoTone ? ' & ' : ' or '
  const named =
    golds.length === p.metals.length && golds.length > 1
      ? `${golds.map((m) => m.replace(' Gold', '')).join(joiner)} Gold`
      : p.metals.join(joiner)
  return p.purity ? `${p.purity} ${named}` : named
}

/** "Marquise & Round", for captions and the spec table. */
export const shapeLabel = (p: Product): string | undefined => (p.shapes.length ? p.shapes.join(' & ') : undefined)

/** Carat weight as jewellers write it: two decimals, no trailing noise. */
export const caratLabel = (c: number): string => `${c.toFixed(2)} ct`

/** One-line summary under a piece's name, built only from the facts we have. */
export const specLine = (p: Product): string => {
  const known = [metalLabel(p), p.carat !== undefined ? caratLabel(p.carat) : undefined].filter(Boolean)
  if (known.length) return known.join(' · ')
  return [p.type && SINGULAR[p.type], p.shapes[0] && `${p.shapes[0]} cut`].filter(Boolean).join(' · ')
}

export const METAL_DOTS: Record<Metal, string> = {
  'Yellow Gold': '#D4AF37',
  'White Gold': '#DDE1E4',
  'Rose Gold': '#D6A093',
  Platinum: '#C7CBCE',
  Silver: '#BEC3C6',
}

/** Backdrop behind a piece's photo while it loads: sand (--photo in global.css). */
export const mediaBackground = (_p?: Product): string => '#e8dac1'

/** Ask Shopify's image CDN for a copy no wider than needed. Other URLs pass through untouched. */
export const sized = (url: string, width: number): string => {
  if (!/cdn\.shopify\.com\/|\/cdn\/shop\//.test(url)) return url
  const bare = url.replace(/([?&])width=\d+(&|$)/, '$1').replace(/[?&]$/, '')
  return `${bare}${bare.includes('?') ? '&' : '?'}width=${width}`
}

/** A srcset of CDN copies, so each screen downloads only the width it can show. */
export const srcSetFor = (url: string, widths: number[]): string | undefined =>
  /cdn\.shopify\.com\/|\/cdn\/shop\//.test(url) ? widths.map((w) => `${sized(url, w)} ${w}w`).join(', ') : undefined

/** Card and tile photo widths on offer (the browser picks one from the layout width and pixel density). */
export const PHOTO_WIDTHS = [300, 400, 500, 600, 700, 800, 1000]

/** Width for a film's still frame: phones get a smaller one (a poster has no srcset). */
export const posterWidth = (wide: number): number =>
  typeof window !== 'undefined' && window.innerWidth < 700 ? 640 : wide

/**
 * True on devices with a mouse or trackpad. Touch screens never show the second
 * "hover" photo, so they never download it.
 */
export const canHover: boolean =
  typeof window !== 'undefined' && !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches

/**
 * True when the visitor's browser reports Data Saver or a slow connection (2G/3G).
 * Films then stay on their still frame until the visitor presses play.
 */
export const lightMode: boolean = (() => {
  if (typeof navigator === 'undefined') return false
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  return !!c && (c.saveData === true || ['slow-2g', '2g', '3g'].includes(c.effectiveType ?? ''))
})()

/** Primary card image, if the piece has photography. */
export const cardImageFor = (p: Product): string | undefined => p.images[0]

/** Second angle shown on card hover, if there is one. */
export const hoverImageFor = (p: Product): string | undefined => p.images[1]

/** Find a piece by its Shopify handle. */
export const byHandle = (handle: string): Product | undefined => PRODUCTS.find((p) => p.id === handle)

/* ---------------- Search ---------------- */

/** The words of a text, lower case, without accents or punctuation ("Pavé Hoop, 14K" gives pave, hoop, 14k). */
const wordsIn = (s: string): string[] =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9.]+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean)

const SEARCH_WORDS = new Map<string, string[]>()
const searchWords = (p: Product): string[] => {
  let found = SEARCH_WORDS.get(p.id)
  if (!found) {
    const facts = [p.name, displayName(p), p.type, p.type && SINGULAR[p.type], p.style, p.stone, p.stoneDetail, metalLabel(p), ...p.metals, ...p.shapes]
    if (p.carat !== undefined) facts.push(caratLabel(p.carat), 'carat')
    found = wordsIn(facts.filter(Boolean).join(' '))
    SEARCH_WORDS.set(p.id, found)
  }
  return found
}

/** True when `word` begins with what was typed; a whole number only with that number (5 begins 5.06, not 50). */
const begins = (word: string, typed: string): boolean =>
  word.startsWith(typed) && !(/^\d+$/.test(typed) && /^\d/.test(word.slice(typed.length)))

/**
 * True when every word typed begins a word in the piece's facts, in any order
 * ("emerald ring", "14k yellow gold"). Beginnings only, so "ring" doesn't bring up
 * earrings; a plural finds the singular too. "2 carat" or "2ct" asks for the piece's
 * weight: 2.00 to 2.99 ct.
 */
export const matchesSearch = (p: Product, query: string): boolean => {
  const weights: string[] = []
  const words = wordsIn(
    query.replace(/(\d+(?:\.\d+)?)\s*(?:ct|carat)s?\b/gi, (_, n: string) => {
      weights.push(n)
      return ' '
    }),
  )
  if (!weights.length && !words.length) return false
  const { carat } = p
  if (!weights.every((n) => carat !== undefined && begins(carat.toFixed(2), n))) return false
  return words.every((typed) => {
    const start = typed.length > 3 ? typed.replace(/s$/, '') : typed
    return searchWords(p).some((w) => begins(w, start))
  })
}

export interface Filters {
  /** Words from the search box; empty when the shopper isn't searching. */
  query: string
  types: ProductType[]
  shapes: Shape[]
  metals: Metal[]
  carats: CaratBucket[]
  styles: Style[]
  priceMax: number
}

export const EMPTY_FILTERS: Filters = {
  query: '',
  types: [],
  shapes: [],
  metals: [],
  carats: [],
  styles: [],
  priceMax: PRICE_CAP,
}

export type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'carat-desc'

const has = <T,>(list: T[], v: T | undefined): boolean => v !== undefined && list.includes(v)
const any = <T,>(list: T[], values: T[]): boolean => values.some((v) => list.includes(v))

export const passes = (p: Product, f: Filters): boolean => {
  if (f.query && !matchesSearch(p, f.query)) return false
  if (f.types.length && !has(f.types, p.type)) return false
  if (f.shapes.length && !any(f.shapes, p.shapes)) return false
  if (f.metals.length && !any(f.metals, p.metals)) return false
  if (f.styles.length && !has(f.styles, p.style)) return false
  if (f.carats.length && !(p.carat !== undefined && f.carats.includes(caratBucket(p.carat)))) return false
  // A price ceiling only applies once the slider is moved, and then only priced pieces qualify.
  if (f.priceMax < PRICE_CAP && !(p.price > 0 && p.price <= f.priceMax)) return false
  return true
}

/** Count of cards matching `value` for facet `kind`, with every OTHER active filter applied. */
export const countFor = (
  filters: Filters,
  kind: 'types' | 'shapes' | 'metals' | 'styles' | 'carats',
  value: string,
): number => {
  const f = { ...filters, [kind]: [] as string[] }
  return countCards(PRODUCTS.filter((p) => {
    if (!passes(p, f as Filters)) return false
    if (kind === 'carats') return p.carat !== undefined && caratBucket(p.carat) === value
    if (kind === 'shapes') return (p.shapes as string[]).includes(value)
    if (kind === 'metals') return (p.metals as string[]).includes(value)
    const attr = { types: p.type, styles: p.style }[kind]
    return attr === value
  }))
}

/** 'featured' keeps the curated display order (curation.ts): category by category. */
export const sortProducts = (list: Product[], sort: SortKey): Product[] => {
  // Unpriced pieces always sit after priced ones when sorting by price.
  const unpriced = (x: Product) => (x.price > 0 ? 0 : 1)
  return [...list].sort((a, b) => {
    if (sort === 'price-asc') return unpriced(a) - unpriced(b) || a.price - b.price
    if (sort === 'price-desc') return unpriced(a) - unpriced(b) || b.price - a.price
    if (sort === 'carat-desc') return (b.carat ?? 0) - (a.carat ?? 0)
    return 0
  })
}
