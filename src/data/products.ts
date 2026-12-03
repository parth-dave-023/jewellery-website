import { injectedCatalog, isShopify, toProducts } from '../shopify'
import { previewProducts } from './previewCatalog'

export type ProductType = 'Rings' | 'Necklaces' | 'Earrings' | 'Bracelets' | 'Pendants'
export type Shape =
  | 'Round' | 'Oval' | 'Emerald' | 'Princess' | 'Pear' | 'Marquise'
  | 'Cushion' | 'Asscher' | 'Radiant' | 'Hexagon' | 'Baguette' | 'Heart'
export type Metal = 'Yellow Gold' | 'White Gold' | 'Rose Gold' | 'Platinum' | 'Silver'
export type Style =
  | 'Tennis' | 'Statement' | 'Halo' | 'Pave' | 'Solitaire'
  | 'Eternity' | 'Bangle' | 'Minimalist' | 'Three-Stone' | 'Cluster'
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
}

/**
 * The catalogue. On the store it is whatever Shopify has published (injected by
 * the theme); in local dev it is a snapshot of that catalogue. Nothing is ever
 * hard-coded into the production build.
 */
export const PRODUCTS: Product[] = isShopify
  ? injectedCatalog()
  : import.meta.env.DEV
    ? toProducts(previewProducts())
    : []

const ALL_TYPES: ProductType[] = ['Bracelets', 'Necklaces', 'Earrings', 'Rings', 'Pendants']
const ALL_SHAPES: Shape[] = ['Round', 'Oval', 'Emerald', 'Princess', 'Pear', 'Marquise', 'Cushion', 'Asscher', 'Radiant', 'Hexagon', 'Baguette', 'Heart']
const ALL_METALS: Metal[] = ['White Gold', 'Yellow Gold', 'Rose Gold', 'Platinum', 'Silver']
const ALL_STYLES: Style[] = ['Tennis', 'Statement', 'Halo', 'Pave', 'Solitaire', 'Eternity', 'Bangle', 'Minimalist', 'Three-Stone', 'Cluster']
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

/** Pieces marked New in Shopify, in catalogue order. */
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

/** Backdrop behind a piece's photo while it loads (the studio's dark teal). */
export const mediaBackground = (_p?: Product): string => '#1b3a3d'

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

export interface Filters {
  types: ProductType[]
  shapes: Shape[]
  metals: Metal[]
  carats: CaratBucket[]
  styles: Style[]
  priceMax: number
}

export const EMPTY_FILTERS: Filters = {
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
  if (f.types.length && !has(f.types, p.type)) return false
  if (f.shapes.length && !any(f.shapes, p.shapes)) return false
  if (f.metals.length && !any(f.metals, p.metals)) return false
  if (f.styles.length && !has(f.styles, p.style)) return false
  if (f.carats.length && !(p.carat !== undefined && f.carats.includes(caratBucket(p.carat)))) return false
  // A price ceiling only applies once the slider is moved, and then only priced pieces qualify.
  if (f.priceMax < PRICE_CAP && !(p.price > 0 && p.price <= f.priceMax)) return false
  return true
}

/** Count of products matching `value` for facet `kind`, with every OTHER active filter applied. */
export const countFor = (
  filters: Filters,
  kind: 'types' | 'shapes' | 'metals' | 'styles' | 'carats',
  value: string,
): number => {
  const f = { ...filters, [kind]: [] as string[] }
  return PRODUCTS.filter((p) => {
    if (!passes(p, f as Filters)) return false
    if (kind === 'carats') return p.carat !== undefined && caratBucket(p.carat) === value
    if (kind === 'shapes') return (p.shapes as string[]).includes(value)
    if (kind === 'metals') return (p.metals as string[]).includes(value)
    const attr = { types: p.type, styles: p.style }[kind]
    return attr === value
  }).length
}

export const sortProducts = (list: Product[], sort: SortKey): Product[] => {
  const rank = (x: Product) => (x.tag === 'Bestseller' ? 0 : x.tag === 'New' ? 1 : 2)
  // Unpriced pieces always sit after priced ones when sorting by price.
  const unpriced = (x: Product) => (x.price > 0 ? 0 : 1)
  return [...list].sort((a, b) => {
    if (sort === 'price-asc') return unpriced(a) - unpriced(b) || a.price - b.price
    if (sort === 'price-desc') return unpriced(a) - unpriced(b) || b.price - a.price
    if (sort === 'carat-desc') return (b.carat ?? 0) - (a.carat ?? 0)
    return rank(a) - rank(b)
  })
}
