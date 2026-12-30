import { formatAmount, formatPrice, rateNow } from '../currency'
import { PURITY, fileName, isShopify, loadCatalog, toProducts } from '../shopify'
import { DISPLAY_ORDER, DUPLICATES, GROUPS, LEAD_PHOTO, type DesignGroup } from './curation'
import { mixOf } from './mix'
import { previewProducts } from './previewCatalog'
import type { TurnFile } from '../components/turner'

export type ProductType = 'Rings' | 'Necklaces' | 'Earrings' | 'Bracelets' | 'Pendants'
export type Shape =
  | 'Round' | 'Oval' | 'Emerald' | 'Princess' | 'Pear' | 'Marquise'
  | 'Cushion' | 'Asscher' | 'Radiant' | 'Hexagon' | 'Baguette' | 'Heart'
export type Metal = 'Yellow Gold' | 'White Gold' | 'Rose Gold' | 'Platinum' | 'Silver'
export type Style =
  | 'Tennis' | 'Solitaire' | 'Halo' | 'Pave' | 'Three-Stone' | 'Eternity' | 'Band'
  | 'Stud' | 'Hoop' | 'Climber' | 'Drop' | 'Pendant' | 'Station' | 'Cross' | 'Motif'
  | 'Cluster' | 'Bangle' | 'Statement' | 'Minimalist'
export type CaratBucket = 'under1' | '1to2' | '2to5' | '5to10' | '10to20' | '20plus'

/** One purchasable option of a piece (e.g. a hoop diameter, or 14K). */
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
  /** An MP4: a browser goes to any second of that at once. */
  src: string
  /** A lighter copy of it, for a slow connection. */
  light?: string
  /** The seconds that show this piece's metal, when one film shows the metals one after another. */
  part?: [from: number, to: number]
  /** The metal it shows, when it doesn't show the piece's own. */
  shows?: Metal
}

/**
 * One piece in one metal. A Shopify product with a Metal option (White / Yellow / Rose
 * Gold, Silver) gives one of these per metal, each with that metal's photos, prices and
 * film (see toProducts in shopify.ts); together they make one card. A gold's purities
 * (10K, 14K, 18K) are its `variants`, with 'Purity' as their optionName.
 */
export interface Product {
  /** The Shopify handle; for a second or third metal the handle plus "~yellow-gold". */
  id: string
  /** The Shopify product it comes from. */
  handle: string
  /** Its address on the site, which opens it in this metal. */
  link: string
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
  /** e.g. 14K, 18K, 925. Blank on a gold to choose the purity of (see purityOf). */
  purity?: string
  /** The metal in the photos and the film, when that isn't the piece's own (silver: white gold). */
  shownIn?: Metal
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
  /** Its pictures from every side, to turn it by hand (components/Turntable.tsx); and the metal they show, when they don't have its own. */
  turn?: TurnFile & { shows?: Metal }
  blurb?: string
  /** Shopify variant id of the default option. */
  variantId?: number
  /** Set only when the piece comes in more than one option (e.g. Size, Purity). */
  optionName?: string
  variants?: Variant[]
  /** The name of its design, when Shopify gives one (spec.design): pieces with the same name share a card. */
  design?: string
  /** The design it belongs to when the same piece is also sold in other sizes or metals (see designsIn). */
  group?: string
}

const ALL_TYPES: ProductType[] = ['Bracelets', 'Necklaces', 'Earrings', 'Rings', 'Pendants']
const ALL_SHAPES: Shape[] = ['Round', 'Oval', 'Emerald', 'Princess', 'Pear', 'Marquise', 'Cushion', 'Asscher', 'Radiant', 'Hexagon', 'Baguette', 'Heart']
/** The order metals are offered in, everywhere: silver first (the client's wish, 30 Dec 2026). */
const ALL_METALS: Metal[] = ['Silver', 'White Gold', 'Yellow Gold', 'Rose Gold', 'Platinum']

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
 * keeps a card of its own (with its own metals): the choices couldn't tell them apart.
 */
const designsIn = (list: Product[]): Map<string, string> => {
  const byId = new Map(list.map((p) => [p.id, p]))
  const designs = new Map(GROUPS.map((g) => [g.id, g.members.flatMap((h) => byId.get(h) ?? [])]))
  const listed = new Set([...designs.values()].flat())
  for (const p of list) {
    if (!p.design || listed.has(p)) continue
    const name = p.design.toLowerCase()
    const id = GROUPS.find((g) => g.name.toLowerCase() === name)?.id ?? `${p.type} ${name}`
    const taken = designs.get(id)?.some((o) => o.metals.join() === p.metals.join() && o.carat === p.carat)
    const own = taken ? `${id} ${p.handle}` : id
    designs.set(own, [...(designs.get(own) ?? []), p])
  }
  return new Map([...designs].flatMap(([id, pieces]) => (pieces.length > 1 ? pieces.map((p) => [p.id, id] as const) : [])))
}

/**
 * Mixes a list so that alike things end up as far apart as they can be: each kind is
 * spread evenly over the whole of it (a kind with four in it takes a place in each quarter).
 */
const spread = <T>(list: T[], kind: (x: T) => string): T[] => {
  const kinds = new Map<string, T[]>()
  for (const x of list) kinds.set(kind(x), [...(kinds.get(kind(x)) ?? []), x])
  return [...kinds.values()]
    .flatMap((xs) => xs.map((x, i) => ({ x, at: (i + 0.5) / xs.length })))
    .sort((a, b) => a.at - b.at)
    .map(({ x }) => x)
}

/**
 * The shop's arrangement of the catalogue: by category; in each one the designs listed in
 * curation.ts, in that order, and after them all the others, mixed by style and stone shape
 * so that no two look-alikes sit side by side. The sizes and metals of one design stay
 * together, the one to show first in front: in the gold the mix gives it (mix.ts). Each piece
 * leads with its matching photo, and duplicate listings are left out.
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
  // The new collection is listed by its code, which its handles end with ("…-mjr2605048").
  const rankOf = (p: Product) => rank.get(p.handle) ?? rank.get(p.handle.split('-').pop()!.toUpperCase()) ?? Infinity
  const byRank = (a: Product, b: Product) => (rankOf(a) === rankOf(b) ? 0 : rankOf(a) - rankOf(b))

  const designs = new Map<string, Product[]>()
  for (const p of kept) {
    const key = groupOf.get(p.id) ?? p.id
    designs.set(key, [...(designs.get(key) ?? []), p])
  }
  /** Shown first: the option listed first, else the heaviest one (its stones show best). */
  const lead = (a: Product, b: Product) => byRank(a, b) || (b.carat ?? 0) - (a.carat ?? 0)
  for (const options of designs.values()) options.sort(lead)

  return [...ALL_TYPES, undefined].flatMap((type) => {
    const all = [...designs.values()].filter(([p]) => p.type === type)
    const listed = all.filter(([p]) => rankOf(p) < Infinity).sort(([a], [b]) => byRank(a, b))
    const others = all.filter(([p]) => rankOf(p) === Infinity)
    const mixed = spread(spread(others, ([p]) => String(p.shapes[0])), ([p]) => String(p.style))
    const ordered = [...listed, ...mixed]
    // Of each piece, the metal it is seen in comes first.
    const inMix = mixOf(ordered).flatMap((metal, i) => {
      const seen = (p: Product) => Number(!!metal && p.metals.includes(metal))
      return ordered[i].sort((a, b) => lead(a, b) || seen(b) - seen(a))
    })
    return inMix.map((p) => {
      const group = groupOf.get(p.id)
      const shown = withLeadPhoto(p)
      return group ? { ...shown, group } : shown
    })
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

/** Metal first (silver, white, yellow, rose), then carat weight, smallest first. */
const optionOrder = (a: Product, b: Product): number => {
  const metal = (p: Product) => (p.metals.length ? ALL_METALS.indexOf(p.metals[0]) : ALL_METALS.length)
  return metal(a) - metal(b) || (a.carat ?? 0) - (b.carat ?? 0)
}

const BY_GROUP = new Map<string, Product[]>()
for (const p of PRODUCTS) if (p.group) BY_GROUP.set(p.group, [...(BY_GROUP.get(p.group) ?? []), p])
for (const options of BY_GROUP.values()) options.sort(optionOrder)

/** Every size and metal a design comes in, in option order (just the piece itself when it has none). */
export const optionsOf = (p: Product): Product[] => (p.group && BY_GROUP.get(p.group)) || [p]

/** Each piece of the shop once, in all its metals: the one it is seen in (mix.ts) comes first. */
const PIECES = new Map<string, Product[]>()
for (const p of PRODUCTS) PIECES.set(p.handle, [...(PIECES.get(p.handle) ?? []), p])

/**
 * A piece in the metal chosen for the whole shop (`metal` in store.tsx), if it comes in it.
 * Until one is chosen, and otherwise, in the metal it has in the mix.
 */
export const seenIn = (p: Product, metal: Metal | null): Product => {
  const each = PIECES.get(p.handle) ?? [p]
  return (metal && each.find((o) => o.metals.includes(metal))) || each[0]
}

/** The design's name for grouped pieces (e.g. "Tennis Necklace"), else the piece's own. */
export const displayName = (p: Product): string => (p.group && (GROUP_BY_ID.get(p.group)?.name ?? p.design)) || p.name

/** A product link to a duplicate listing opens the piece it duplicates. */
export const resolveHandle = (handle: string): string => DUPLICATES[handle] ?? handle

/**
 * One card on the page: a piece, or a design shown once with its other sizes, always with
 * all its metals to pick from. `product` is the option shown first: the first one, in the
 * group's order of preference, that is in the list given — or, with `keepListOrder`
 * (a sort by price or carat), the one that put the card where it is.
 */
export interface Card {
  key: string
  product: Product
  /** The pieces in the list given, in every metal, in option order (just `product` when there is no choice). */
  options: Product[]
}

export const toCards = (list: Product[], keepListOrder = false): Card[] => {
  const designs = new Map<string, Product[]>()
  for (const p of list) designs.set(p.group ?? p.id, [...(designs.get(p.group ?? p.id) ?? []), p])
  return [...designs].map(([key, pieces]) => {
    const pref = GROUP_BY_ID.get(key)?.members ?? []
    const rankOf = (x: Product) => (pref.includes(x.id) ? pref.indexOf(x.id) : pref.length)
    const product = keepListOrder ? pieces[0] : pieces.reduce((best, x) => (rankOf(x) < rankOf(best) ? x : best))
    const listed = new Set(pieces.map((p) => p.handle))
    return { key, product, options: optionsOf(product).filter((o) => listed.has(o.handle)) }
  })
}

/** How many cards a list of pieces makes (a design in several sizes counts once). */
export const countCards = (list: Product[]): number => new Set(list.map((p) => p.group ?? p.id)).size
/** Rings by setting first, then earrings, necklaces and the rest, so the list reads in families. */
const ALL_STYLES: Style[] = [
  'Tennis', 'Solitaire', 'Halo', 'Pave', 'Three-Stone', 'Eternity', 'Band', 'Stud', 'Hoop', 'Climber', 'Drop',
  'Pendant', 'Station', 'Cross', 'Motif', 'Cluster', 'Bangle', 'Statement', 'Minimalist',
]
/** The style as written on the page (Shopify keeps "Pave" without its accent). */
/** A style in the shop's words: a paw print or a key is a "motif" to a jeweller only. */
export const styleLabel = (s: Style): string => (s === 'Pave' ? 'Pavé' : s === 'Motif' ? 'Little figures' : s)
const ALL_CARAT_BUCKETS: { value: CaratBucket; label: string }[] = [
  { value: 'under1', label: 'Under 1 ct' },
  { value: '1to2', label: '1 – 2 ct' },
  { value: '2to5', label: '2 – 5 ct' },
  { value: '5to10', label: '5 – 10 ct' },
  { value: '10to20', label: '10 – 20 ct' },
  { value: '20plus', label: '20 ct +' },
]

export const caratBucket = (c: number): CaratBucket => {
  if (c < 1) return 'under1'
  if (c < 2) return '1to2'
  if (c < 5) return '2to5'
  if (c < 10) return '5to10'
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

/** Pieces marked New in Shopify, each once, in display order. */
export const NEW_ARRIVALS = [...PIECES.values()].map(([p]) => p).filter((p) => p.tag === 'New')

const PRICES = PRODUCTS.map((p) => p.price).filter((n) => n > 0)
/** The dearest piece's price: a price limit this high is no limit. */
export const PRICE_CAP = Math.max(0, ...PRICES)
export const HAS_PRICES = PRICES.length > 0
export const HAS_CARATS = CARAT_BUCKETS.length > 0
export const TAX_RATE = 0.03

/* Price limits are kept in the shop's currency, like the prices themselves. The slider and the
   menu's ranges offer them in round numbers of the currency on show (see currency.ts). */

/** The nearest round number, one that starts with these figures: ₹46,750 is about ₹50,000. */
const roundNumber = (n: number, figures: number[]): number => {
  const ten = 10 ** Math.floor(Math.log10(n))
  const off = (x: number) => Math.abs(Math.log(x / n))
  return [...figures, 10].map((f) => f * ten).reduce((best, x) => (off(x) < off(best) ? x : best))
}

/** The price slider in the currency on show: from the first step that has a piece to the one that has them all. */
export const priceScale = (): { min: number; max: number; step: number } => {
  if (!HAS_PRICES) return { min: 0, max: 0, step: 1 }
  const rate = rateNow()
  const step = Math.max(1, roundNumber((PRICE_CAP * rate) / 100, [1, 2, 5]))
  const stepUp = (price: number) => Math.ceil((price * rate) / step) * step
  return { min: stepUp(Math.min(...PRICES)), max: stepUp(PRICE_CAP), step }
}

/** The slider only makes sense between two different prices. */
export const hasPriceRange = (): boolean => {
  const { min, max } = priceScale()
  return max > min
}

/** A price range as the chips write it: "Up to $1,000", "$1,000 – $2,500", "$10,000 and up". */
export const priceRangeLabel = (min: number, max: number): string =>
  min <= 0 ? `Up to ${formatPrice(max)}` : max >= PRICE_CAP ? `${formatPrice(min)} and up` : `${formatPrice(min)} – ${formatPrice(max)}`

/** "Shop by price" in the menu: the ranges that hold at least one piece. Empty until pieces have prices. */
export const priceBands = (): { min: number; max: number; label: string }[] => {
  const rate = rateNow()
  const inShops = (amount: number) => Math.round((amount / rate) * 100) / 100
  return [0, 500, 1000, 2500, 5000, 10000]
    .map((dollars) => dollars && roundNumber(dollars * rate, [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8]))
    .map((from, i, steps) => {
      const to = steps[i + 1] ?? Infinity
      const min = inShops(from)
      const max = Math.min(inShops(to), PRICE_CAP)
      const label = !from
        ? `Up to ${formatAmount(to)}`
        : max < PRICE_CAP
          ? `${formatAmount(from)} – ${formatAmount(to)}`
          : `${formatAmount(from)} and up`
      return { min, max, label }
    })
    .filter(({ min, max }) => PRICES.some((n) => n >= min && n <= max))
}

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

/** What a gold is chosen in until the shopper picks another: the one the shop's Etsy prices are for. */
const USUAL_PURITY = '14K'

/** True for a gold that comes in several purities (10K, 14K, 18K). */
export const hasPurities = (p: Product): boolean => p.optionName === PURITY && !!p.variants

/**
 * The purity a gold is chosen in: the one wanted, else the usual one, and never one that
 * can't be bought while another can. Nothing for a piece without a choice of purity.
 */
export const purityOf = (p: Product, wanted?: string | null): Variant | undefined => {
  if (!hasPurities(p)) return undefined
  const forSale = p.variants!.filter((v) => canBuy(p, v))
  const list = forSale.length ? forSale : p.variants!
  return list.find((v) => v.label === wanted) ?? list.find((v) => v.label === USUAL_PURITY) ?? list[0]
}

/** The gold purities on offer in these pieces, lowest first: 10K, 14K, 18K. */
export const puritiesIn = (list: Product[]): string[] =>
  [...new Set(list.flatMap((p) => (hasPurities(p) ? p.variants!.map((v) => v.label) : [])))]
    .sort((a, b) => parseInt(a) - parseInt(b))

/** "A, B or C". */
export const listed = (names: string[], last = 'or'): string => names.join(', ').replace(/, ([^,]+)$/, ` ${last} $1`)

/**
 * "White Gold", "14K White Gold" (`v` is the purity chosen), "Sterling Silver", "14K White
 * or Yellow Gold", "14K Rose & White Gold" — or nothing when unknown.
 */
export const metalLabel = (p: Product, v?: Variant): string | undefined => {
  if (!p.metals.length) return undefined
  if (p.metals.length === 1 && p.metals[0] === 'Silver') return 'Sterling Silver'
  const golds = p.metals.filter((m) => m.endsWith('Gold'))
  const list = (names: string[]) => (p.twoTone ? names.join(' & ') : listed(names))
  const named =
    golds.length === p.metals.length && golds.length > 1
      ? `${list(golds.map((m) => m.replace(' Gold', '')))} Gold`
      : list(p.metals)
  const purity = v && hasPurities(p) ? v.label : p.purity
  return purity ? `${purity} ${named}` : named
}

/** The metals a piece comes in, in the order they are offered. */
export const metalsOf = (p: Product): Metal[] => {
  const options = optionsOf(p)
  return ALL_METALS.filter((m) => options.some((o) => o.metals.includes(m)))
}

/** Every metal a piece comes in: "Sterling Silver, or 10K, 14K or 18K White, Yellow or Rose Gold". */
export const allMetalsLabel = (p: Product): string | undefined => {
  const metals = metalsOf(p)
  const golds = metals.filter((m) => m.endsWith('Gold'))
  const purities = puritiesIn(optionsOf(p))
  const gold = metalLabel({ ...p, metals: golds, purity: purities.length ? listed(purities) : p.purity })
  const others = metals.filter((m) => !golds.includes(m)).map((m) => metalLabel({ ...p, metals: [m], purity: undefined })!)
  return [...others, gold].filter(Boolean).join(', or ') || undefined
}

/** "Marquise & Round", for captions and the spec table. */
export const shapeLabel = (p: Product): string | undefined => (p.shapes.length ? p.shapes.join(' & ') : undefined)

/** Carat weight as jewellers write it: two decimals, no trailing noise. */
export const caratLabel = (c: number): string => `${c.toFixed(2)} ct`

/**
 * The piece in words, with the choices made for it: "Round Tennis Bracelet in 14K white
 * gold, 26.00 ct, 7 in (17.8 cm)". For messages to the shop.
 */
export const described = (p: Product, fit?: string, v?: Variant): string => {
  const metal = metalLabel(p, v)?.replace(/[A-Z][a-z]+/g, (w) => w.toLowerCase())
  const carats = new Set(optionsOf(p).map((o) => o.carat)).size
  return [
    displayName(p) + (metal ? ` in ${metal}` : ''),
    carats > 1 && p.carat !== undefined ? caratLabel(p.carat) : undefined,
    fit,
  ].filter(Boolean).join(', ')
}

/** The address of a piece on the site, in the option chosen. */
export const linkTo = (p: Product, v?: Variant): string => (v ? `/products/${p.handle}?variant=${v.id}` : p.link)

/** One-line summary under a piece's name, built only from the facts we have (and the option chosen, in the bag). */
export const specLine = (p: Product, v?: Variant): string => {
  if (v && !hasPurities(p)) return `${v.label} · ${specLine(p)}`
  const known = [metalLabel(p, v), p.carat !== undefined ? caratLabel(p.carat) : undefined].filter(Boolean)
  if (known.length) return known.join(' · ')
  return [p.type && SINGULAR[p.type], p.shapes[0] && `${p.shapes[0]} cut`].filter(Boolean).join(' · ')
}

/**
 * The same line for a piece on show in one of its metals only because a photo has to be in one:
 * how many it comes in, so that it never seems to come in that one alone. "4 metals · 12.50 ct".
 */
export const offerLine = (p: Product): string => {
  const metals = metalsOf(p).length
  if (metals < 2) return specLine(p)
  return [`${metals} metals`, p.carat !== undefined ? caratLabel(p.carat) : undefined].filter(Boolean).join(' · ')
}

export const METAL_DOTS: Record<Metal, string> = {
  'Yellow Gold': '#D4AF37',
  'White Gold': '#DDE1E4',
  'Rose Gold': '#D6A093',
  Platinum: '#C7CBCE',
  Silver: '#A9AEB3',
}

/** Backdrop behind a piece's photo while it loads: white, like the photos (--photo in global.css). */
export const mediaBackground = (_p?: Product): string => '#ffffff'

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

/** The photo of the piece worn by a model, if it has one: its file name ends in "-worn". */
export const wornPhoto = (p: Product): string | undefined => p.images.find((u) => /-worn(_|$)/.test(fileName(u)))

/** The photo shown on card hover: the piece worn, or else a second angle, if there is one. */
export const hoverImageFor = (p: Product): string | undefined => wornPhoto(p) ?? p.images[1]

/** Find a piece by its Shopify handle, or by the code its handle ends with ("MJR2605048"): in the metal it has in the mix. */
export const byHandle = (handle: string): Product | undefined =>
  PRODUCTS.find((p) => p.handle === handle || p.handle.endsWith(`-${handle.toLowerCase()}`))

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
    // The handle too: it ends with the piece's code, so the shop can look a piece up by it.
    const facts = [p.name, displayName(p), p.type, p.type && SINGULAR[p.type], p.style, p.stone, p.stoneDetail, metalLabel(p), p.purity, ...puritiesIn([p]), ...p.metals, ...p.shapes, p.handle]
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

/** True when the words searched for leave this piece one metal of the several it comes in: "yellow gold ring", "925". */
export const namesMetal = (query: string, p: Product): boolean => {
  const each = PIECES.get(p.handle) ?? [p]
  return each.length > 1 && each.filter((o) => matchesSearch(o, query)).length === 1
}

/** Without the metal: it is chosen for the whole shop at once (`metal` in store.tsx). */
export interface Filters {
  /** Words from the search box; empty when the shopper isn't searching. */
  query: string
  types: ProductType[]
  shapes: Shape[]
  carats: CaratBucket[]
  styles: Style[]
  priceMin: number
  priceMax: number
}

export const EMPTY_FILTERS: Filters = {
  query: '',
  types: [],
  shapes: [],
  carats: [],
  styles: [],
  priceMin: 0,
  priceMax: PRICE_CAP,
}

/* ---------------- Links to a filtered collection ---------------- */

/**
 * The filters, and the metal to see the pieces in, as part of a page address:
 * /collections/all?shape=Oval&metal=Rose+Gold. It gives the menu's choices real links, which
 * work from every page of the site, in a new tab, and when shared. (Shopify ignores these;
 * filtersFromLink and metalFromLink read them.)
 */
export const shopLink = (f: Partial<Filters>, metal?: Metal | null): string => {
  const q = new URLSearchParams()
  const add = (name: string, values: (string | number)[] = []) => values.forEach((v) => q.append(name, String(v)))
  add('shape', f.shapes)
  if (metal) add('metal', [metal])
  add('carat', f.carats)
  add('style', f.styles)
  if (f.priceMin) add('from', [f.priceMin])
  if (f.priceMax !== undefined && f.priceMax < PRICE_CAP) add('to', [f.priceMax])
  const [type, ...others] = f.types ?? []
  if (others.length) add('type', f.types)
  const page = type && !others.length ? type.toLowerCase() : 'all'
  return `/collections/${page}${String(q) ? `?${q}` : ''}`
}

/** An address may be typed by hand: "rose-gold" is Rose Gold too. */
const plain = (words: string): string => words.toLowerCase().replace(/[-_\s]+/g, ' ').trim()

/** The filters an address asks for (see shopLink), keeping only the ones the catalogue has. */
export const filtersFromLink = (path: string, search: string): Partial<Filters> => {
  const q = new URLSearchParams(search)
  const pick = <T extends string>(name: string, known: T[]): T[] => known.filter((v) => q.getAll(name).some((asked) => plain(asked) === plain(v)))
  const page = path.match(/\/collections\/([^/?#]+)/)?.[1]?.toLowerCase()
  const amount = (name: string): number => Math.max(0, Number(q.get(name)) || 0)
  return {
    types: [...new Set([...TYPES.filter((t) => t.toLowerCase() === page), ...pick('type', TYPES)])],
    shapes: pick('shape', SHAPES),
    carats: pick('carat', CARAT_BUCKETS.map((b) => b.value)),
    styles: pick('style', STYLES),
    priceMin: HAS_PRICES ? amount('from') : 0,
    priceMax: HAS_PRICES && amount('to') ? Math.min(amount('to'), PRICE_CAP) : PRICE_CAP,
  }
}

/** The metal an address asks for, or a remembered one, if there are pieces in it. */
export const knownMetal = (name: string | null): Metal | null => METALS.find((m) => plain(m) === plain(name ?? '')) ?? null
export const metalFromLink = (search: string): Metal | null => knownMetal(new URLSearchParams(search).get('metal'))

export type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'carat-desc'

const has = <T,>(list: T[], v: T | undefined): boolean => v !== undefined && list.includes(v)
const any = <T,>(list: T[], values: T[]): boolean => values.some((v) => list.includes(v))

export const passes = (p: Product, f: Filters): boolean => {
  if (f.query && !matchesSearch(p, f.query)) return false
  if (f.types.length && !has(f.types, p.type)) return false
  if (f.shapes.length && !any(f.shapes, p.shapes)) return false
  if (f.styles.length && !has(f.styles, p.style)) return false
  if (f.carats.length && !(p.carat !== undefined && f.carats.includes(caratBucket(p.carat)))) return false
  // A price limit only applies once one is chosen, and then only priced pieces qualify.
  if (f.priceMin > 0 && p.price < f.priceMin) return false
  if (f.priceMax < PRICE_CAP && !(p.price > 0 && p.price <= f.priceMax)) return false
  return true
}

/**
 * The pieces that pass these filters, each once: in the metal chosen for the whole shop (and
 * only the ones that come in it), or else in the one it has in the mix. Words that name a
 * metal ("yellow gold ring") bring the pieces up in that one.
 */
export const piecesIn = (f: Filters, metal: Metal | null): Product[] =>
  [...PIECES.values()].flatMap((each) => {
    const seen = seenIn(each[0], metal)
    if (metal && !seen.metals.includes(metal)) return []
    const p = f.query ? [seen, ...each].find((o) => matchesSearch(o, f.query)) : seen
    return p && passes(p, f) ? [p] : []
  })

/** Count of cards matching `value` for facet `kind`, with every OTHER active filter applied. */
export const countFor = (
  filters: Filters,
  metal: Metal | null,
  kind: 'types' | 'shapes' | 'styles' | 'carats',
  value: string,
): number => {
  const f = { ...filters, [kind]: [] as string[] }
  return countCards(piecesIn(f, metal).filter((p) => {
    if (kind === 'carats') return p.carat !== undefined && caratBucket(p.carat) === value
    if (kind === 'shapes') return (p.shapes as string[]).includes(value)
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
