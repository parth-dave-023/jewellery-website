// Bridge between the storefront app and the real Shopify store when the app is
// embedded in the Shopify theme. Before the bundle runs, the theme sets
// window.MJ_SHOPIFY (shop info) and window.MJ_FEED (the live catalogue, already on
// its way in parts). Outside Shopify (local dev) these are absent; the app then
// previews a snapshot of the catalogue (see data/previewCatalog.ts) with the demo
// checkout.
import type { Product, ProductType, ProductVideo, Shape, Metal, Style, Variant } from './data/products'

export interface InjectedVariant {
  id: number
  title: string
  price: number
  available: boolean
  /** Units in stock when Shopify tracks stock and doesn't allow overselling. */
  max?: number | null
}

/** One product exactly as the theme's templates/collection.mj-pieces.liquid writes it. */
export interface InjectedProduct {
  id: number | string
  handle: string
  title: string
  productType?: string | null
  optionName?: string | null
  variants?: InjectedVariant[]
  images?: string[]
  /** Video uploaded to the product in Shopify (served from Shopify's CDN). */
  video?: {
    poster?: string | null
    sources?: { url: string; format?: string | null; height?: number | null }[]
  } | null
  /** Externally hosted clip, from the spec.video_url metafield. */
  videoUrl?: string | null
  type?: string | null
  /** One shape, or several separated by commas (e.g. "Marquise, Round"). */
  shape?: string | null
  /**
   * One metal; several separated by commas when the piece comes in more than one
   * ("White Gold, Yellow Gold"); or joined with "&" when one piece combines them
   * ("Rose Gold & White Gold").
   */
  metal?: string | null
  purity?: string | null
  stone?: string | null
  stoneDetail?: string | null
  carat?: number | string | null
  metalWeight?: number | string | null
  style?: string | null
  tag?: string | null
  blurb?: string | null
  /** The design's name, on a piece that is also listed in other sizes or metals. */
  design?: string | null
  /**
   * Which gold the film shows when, for a film of the piece in one gold after another:
   * "White Gold 20, Yellow Gold 20, Rose Gold 20" (seconds each). Blank: one film for all.
   */
  film?: string | null
  /**
   * The file with its pictures from every side, and which of its bytes show which gold:
   * "White Gold 0-1612249, Yellow Gold 3314968-5122457". Blank: it can't be turned by hand.
   */
  turn?: { src: string; parts: string } | null
}

/** One part of the catalogue: up to 100 pieces, and how many parts there are in all. */
interface FeedPart {
  pages: number
  products: InjectedProduct[]
}

interface MJWindow {
  MJ_SHOPIFY?: {
    domain: string
    currency: string
    policies?: Partial<Record<'privacy' | 'refund' | 'shipping' | 'terms', string | null>>
    pages?: Partial<Record<'about' | 'contact', string | null>>
  }
  /**
   * The live catalogue. The theme starts asking for every part at the top of the page,
   * all at once, before this script has arrived (snippets/mj-catalog.liquid). `parts`
   * holds those requests in order; one that failed gives null.
   */
  MJ_FEED?: { url: string; parts: Promise<FeedPart | null>[] }
  /** The catalogue written into the page itself: how the theme did it before MJ_FEED (250 pieces at most). */
  MJ_PRODUCTS?: InjectedProduct[]
  /** The day's exchange rates, asked for at the top of the page as well (see currency.ts). */
  MJ_RATES?: Promise<string>
}
const w = (typeof window !== 'undefined' ? window : {}) as unknown as MJWindow

/**
 * True when the app runs on the store: real catalogue, real bag and Shopify's own
 * checkout. A production build is only ever served by the Shopify theme, so there
 * it is always true. The demo checkout (with its sample card fields), demo totals
 * and demo newsletter exist only in `npm run dev` previews and are left out of the
 * compiled app, so the live site can never show a payment form that isn't Shopify's.
 */
export const isShopify: boolean = import.meta.env.DEV ? !!w.MJ_SHOPIFY : true

/** The currency Shopify keeps the prices in, and charges at checkout. */
export const shopCurrency: string = w.MJ_SHOPIFY?.currency || 'USD'

export const ratesAsked = w.MJ_RATES

/** Shop details the theme passes along: the contact and about pages, and the policy pages. The
 *  shop's email address is not among them: customers write through the contact form. */
export const shopInfo = {
  /** Where "Contact us" links go. The app opens the contact window instead of following them. */
  contactPage: w.MJ_SHOPIFY?.pages?.contact || '/#contact',
  aboutPage: w.MJ_SHOPIFY?.pages?.about || undefined,
  policies: [
    ['Privacy policy', w.MJ_SHOPIFY?.policies?.privacy],
    ['Refund policy', w.MJ_SHOPIFY?.policies?.refund],
    ['Shipping policy', w.MJ_SHOPIFY?.policies?.shipping],
    ['Terms of service', w.MJ_SHOPIFY?.policies?.terms],
  ].filter((p): p is [string, string] => typeof p[1] === 'string' && p[1].length > 0),
}

const TYPES: ProductType[] = ['Rings', 'Necklaces', 'Earrings', 'Bracelets', 'Pendants']
const SHAPES: Shape[] = ['Round', 'Oval', 'Emerald', 'Princess', 'Pear', 'Marquise', 'Cushion', 'Asscher', 'Radiant', 'Hexagon', 'Baguette', 'Heart']
const METALS: Metal[] = ['Yellow Gold', 'White Gold', 'Rose Gold', 'Platinum', 'Silver']
const STYLES: Style[] = [
  'Tennis', 'Solitaire', 'Halo', 'Pave', 'Three-Stone', 'Eternity', 'Band', 'Stud', 'Hoop', 'Climber', 'Drop',
  'Pendant', 'Station', 'Cross', 'Motif', 'Cluster', 'Bangle', 'Statement', 'Minimalist',
]

/** A spec value is used only if it is one the storefront knows; otherwise it is left blank. */
const pick = <T extends string>(v: unknown, list: T[]): T | undefined =>
  typeof v === 'string' && (list as string[]).includes(v) ? (v as T) : undefined

/** Values separated by commas (or "&"), keeping only the ones the storefront knows. */
const pickAll = <T extends string>(v: unknown, list: T[]): T[] =>
  typeof v === 'string'
    ? v.split(/[,&]/).map((s) => s.trim()).filter((s): s is T => (list as string[]).includes(s))
    : []

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''))
  return Number.isFinite(n) && n > 0 ? n : undefined
}

const text = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined)

/** Its film: Shopify makes several copies of one. The 720p, and the 480p for a slow connection. Phones get the 720p
 *  too, unless it is a heavy one (Shopify writes how heavy in the address: "…720p-4.5Mbps…"). */
const pickVideo = (p: InjectedProduct): ProductVideo | undefined => {
  const mp4 = (p.video?.sources ?? []).filter((s) => s.url && s.format === 'mp4')
  if (!mp4.length) return p.videoUrl ? { src: p.videoUrl } : undefined
  const near = (height: number) =>
    [...mp4].sort((a, b) => Math.abs((a.height ?? 0) - height) - Math.abs((b.height ?? 0) - height))[0].url
  const heavy = Number(near(720).match(/-([\d.]+)Mbps/)?.[1] ?? 0) > 2.5
  const phone = typeof window !== 'undefined' && window.innerWidth < 700
  const [src, light] = [near(phone && heavy ? 480 : 720), near(480)]
  return { src, light: light === src ? undefined : light }
}

/* ---------------- One product in several golds ---------------- */

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/** A photo's file name without its folder, extension or CDN settings. */
export const fileName = (url: string): string => (url.split('?')[0].split('/').pop() ?? '').replace(/\.[a-z0-9]+$/i, '')

/** The option that gives a gold its purity: 10K, 14K or 18K (see `optionName` in products.ts). */
export const PURITY = 'Purity'

/** What a variant is made of. Shopify joins its options with " / ": "White Gold / 14K", "Silver / 925". */
const madeOf = (v: InjectedVariant): { metal?: Metal; purity?: string } => {
  const [metal, purity] = v.title.split(' / ')
  return { metal: pick(metal, METALS), purity: text(purity) }
}

/**
 * True when the product's first Shopify option is its metal (Metal: White Gold, Yellow
 * Gold, Rose Gold, Silver), with or without a purity after it (Purity: 10K, 14K, 18K,
 * 925). Such a piece becomes one app product per metal, each with its own photos, prices
 * and part of the film, and the purities are that gold's options. OptionPicker offers
 * them all together, like any design that comes in several metals.
 */
const comesInMetals = (p: InjectedProduct): boolean =>
  /^(metal|gold)\b/i.test(p.optionName ?? '') && !!p.variants?.length && p.variants.every((v) => madeOf(v).metal)

/** The metal a photo shows, said in its file name ("…-yellow-gold-…"); none: it goes with every metal. */
const metalInPhoto = (url: string): Metal | undefined => {
  const name = fileName(url).toLowerCase()
  return METALS.find((m) => name.includes(slug(m)))
}

/** The seconds of the film that show this metal or, when it doesn't show it, the first metal it does show. A part starts
 *  a frame late, so that the last picture of the metal before never flashes by. */
const filmPart = (film: string, metal: Metal): Pick<ProductVideo, 'part' | 'shows'> => {
  let at = 0
  const all = [...film.matchAll(/([A-Za-z ]+?)\s+(\d+(?:\.\d+)?)/g)].flatMap(([, name, seconds]) => {
    const from = at
    at += Number(seconds)
    const shows = pick(name.trim(), METALS)
    return shows ? [{ shows, part: [from + 0.04, at] as [number, number] }] : []
  })
  const own = all.find((f) => f.shows === metal)
  return own ? { part: own.part } : (all[0] ?? {})
}

/** Its pictures from every side in this metal or, when there are none in it, in the first metal that has them. */
const turnIn = (p: InjectedProduct, metal?: Metal): Product['turn'] => {
  const all = [...(p.turn?.parts ?? '').matchAll(/([A-Za-z ]+?)\s+(\d+)-(\d+)/g)].flatMap(([, name, from, to]) => {
    const shows = pick(name.trim(), METALS)
    return shows ? [{ src: p.turn!.src, from: Number(from), to: Number(to), shows }] : []
  })
  const own = all.find((t) => t.shows === metal)
  return own ? { ...own, shows: undefined } : all[0]
}

const inEachMetal = (whole: Product, p: InjectedProduct): Product[] => {
  const metals = new Map<Metal, InjectedVariant[]>()
  for (const v of p.variants ?? []) {
    const metal = madeOf(v).metal!
    metals.set(metal, [...(metals.get(metal) ?? []), v])
  }
  return [...metals].map(([metal, made], i): Product => {
    // Silver has no photos of its own: it is shown in white gold, and its window says so.
    const own = metal !== 'Silver' || whole.images.some((u) => metalInPhoto(u) === metal)
    const look = own ? metal : 'White Gold'
    const shown = whole.images.filter((u) => (metalInPhoto(u) ?? look) === look)
    const images = shown.length ? shown : whole.images
    const purities = made
      .map((v) => toVariant(v, madeOf(v).purity ?? ''))
      .sort((a, b) => parseInt(a.label) - parseInt(b.label))
    const [first] = purities
    return {
      ...whole,
      ...pricesOf(purities),
      // The first metal keeps the product's own name on the site; "~" never occurs in a Shopify handle.
      id: i === 0 ? whole.id : `${whole.id}~${slug(metal)}`,
      link: i === 0 ? whole.link : `${whole.link}?variant=${first.id}`,
      metals: [metal],
      twoTone: undefined,
      purity: purities.length > 1 ? undefined : first.label || whole.purity,
      shownIn: own ? undefined : look,
      images,
      video: whole.video && { ...whole.video, ...(p.film ? filmPart(p.film, look) : {}) },
      turn: turnIn(p, look),
      design: whole.design ?? whole.name,
      optionName: purities.length > 1 ? PURITY : undefined,
      variants: purities.length > 1 ? purities : undefined,
    }
  })
}

const toVariant = (v: InjectedVariant, label: string): Variant => ({
  id: v.id,
  label,
  price: Number(v.price) || 0,
  available: !!v.available,
  max: typeof v.max === 'number' ? v.max : undefined,
})

/** What a piece costs and whether it can be bought, from the options it comes in. */
const pricesOf = (variants: Variant[]): Pick<Product, 'price' | 'available' | 'max' | 'variantId'> => {
  const sellable = variants.filter((v) => v.available && v.price > 0)
  const priced = variants.filter((v) => v.price > 0).map((v) => v.price)
  const first: Variant | undefined = sellable[0] ?? variants[0]
  return {
    price: priced.length ? Math.min(...priced) : 0,
    available: sellable.length > 0,
    max: first?.max,
    variantId: first?.id,
  }
}

/** Map Shopify's catalogue (as injected by the theme) to the app's Product shape. */
export function toProducts(raw: InjectedProduct[]): Product[] {
  return raw.flatMap((p): Product[] => {
    const variants = (p.variants ?? []).map((v) => toVariant(v, v.title))
    const multi = variants.length > 1
    const id = p.handle || String(p.id)
    const whole: Product = {
      id,
      handle: id,
      link: `/products/${id}`,
      name: p.title,
      type: pick(p.type, TYPES) ?? pick(p.productType, TYPES),
      shapes: pickAll(p.shape, SHAPES),
      metals: pickAll(p.metal, METALS),
      twoTone: typeof p.metal === 'string' && p.metal.includes('&') ? true : undefined,
      purity: text(p.purity),
      stone: text(p.stone),
      stoneDetail: text(p.stoneDetail),
      carat: num(p.carat),
      metalWeight: num(p.metalWeight),
      style: pick(p.style, STYLES),
      ...pricesOf(variants),
      tag: p.tag === 'New' || p.tag === 'Bestseller' ? p.tag : undefined,
      images: p.images ?? [],
      video: pickVideo(p),
      turn: turnIn(p, pickAll(p.metal, METALS)[0]),
      blurb: p.blurb || undefined,
      design: text(p.design)?.replace(/\s+/g, ' '),
      optionName: multi ? p.optionName || 'Option' : undefined,
      variants: multi ? variants : undefined,
    }
    return comesInMetals(p) ? inEachMetal(whole, p) : [whole]
  })
}

/**
 * How the catalogue arrived: 'whole'; 'part' when some of it could not be fetched
 * (a dropped connection); 'none' when nothing could. Set by loadCatalog.
 */
export let catalogState: 'whole' | 'part' | 'none' = 'whole'

const wait = (ms: number) => new Promise<null>((done) => setTimeout(() => done(null), ms))

const askForPart = async (url: string): Promise<FeedPart | null> => {
  try {
    const res = await fetch(url)
    return res.ok ? ((await res.json()) as FeedPart) : null
  } catch {
    return null
  }
}

/** A part that hasn't come after this long counts as failed. */
const PART_PATIENCE = 15_000

/** One part of the catalogue: the request the theme started, then two more tries if that failed. */
const getPart = async (url: string, started?: Promise<FeedPart | null>): Promise<FeedPart | null> => {
  let part = await Promise.race([started ?? askForPart(url), wait(PART_PATIENCE)])
  for (const pause of [400, 1500]) {
    if (Array.isArray(part?.products)) return part
    await wait(pause)
    part = await Promise.race([askForPart(url), wait(PART_PATIENCE)])
  }
  return Array.isArray(part?.products) ? part : null
}

/** The live catalogue (empty if nothing is published yet). */
export async function loadCatalog(): Promise<Product[]> {
  const feed = w.MJ_FEED
  if (!feed) return toProducts(w.MJ_PRODUCTS ?? [])
  const parts = await Promise.all(feed.parts.map((started, i) => getPart(feed.url + (i + 1), started)))
  // Pieces were added since the page was made: fetch the parts it didn't know about.
  const known = parts.length
  const more = Math.max(0, ...parts.map((p) => p?.pages ?? 0)) - known
  if (more > 0) parts.push(...(await Promise.all([...Array(more).keys()].map((i) => getPart(feed.url + (known + i + 1))))))
  catalogState = parts.every((p) => p) ? 'whole' : parts.some((p) => p) ? 'part' : 'none'
  // A piece can come twice if the list shifted between two requests: keep it once.
  const byId = new Map(parts.flatMap((p) => p?.products ?? []).map((p) => [p.id, p]))
  return toProducts([...byId.values()])
}

const CHECKOUT_FAILED = 'We could not open checkout just now. Please check your connection and try again.'

const postJson = (url: string, body?: unknown) =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

/**
 * Copy the app's bag into Shopify's real cart, ready for Shopify's hosted checkout
 * (real payment, order + invoice). The app's bag is the source of truth, so
 * Shopify's cart is cleared and the current lines added again.
 *
 * Resolves with null when both steps worked. Otherwise it resolves with a short
 * message for the shopper, who stays on the bag instead of landing on an empty or
 * partly filled checkout. Shopify's own reason is shown when it gives one (for
 * example when fewer pieces are left in stock than are in the bag).
 *
 * A line's `properties` (its ring size or length) stay with it in Shopify's cart,
 * checkout and order, so the same ring in two sizes stays two lines there too.
 */
export async function copyBagToShopifyCart(
  lines: { variantId?: number; qty: number; properties?: Record<string, string> }[],
): Promise<string | null> {
  const items = lines
    .filter((l) => typeof l.variantId === 'number' && l.qty > 0)
    .map((l) => ({ id: l.variantId as number, quantity: l.qty, ...(l.properties ? { properties: l.properties } : {}) }))
  if (!items.length) return CHECKOUT_FAILED
  try {
    if (!(await postJson('/cart/clear.js')).ok) return CHECKOUT_FAILED
    const added = await postJson('/cart/add.js', { items })
    if (!added.ok) {
      const why = (await added.json().catch(() => null)) as { description?: unknown } | null
      const reason = typeof why?.description === 'string' ? why.description.trim() : ''
      return reason || CHECKOUT_FAILED
    }
  } catch {
    return CHECKOUT_FAILED
  }
  return null
}

/**
 * How many pieces are in Shopify's own cart right now, or null if that can't be
 * read. Shopify empties its cart once an order is placed.
 */
export async function shopifyCartCount(): Promise<number | null> {
  try {
    const res = await fetch('/cart.js', { headers: { Accept: 'application/json' } })
    if (!res.ok) return null
    const cart = (await res.json()) as { item_count?: unknown }
    return typeof cart.item_count === 'number' ? cart.item_count : null
  } catch {
    return null
  }
}
