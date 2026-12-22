// Bridge between the storefront app and the real Shopify store when the app is
// embedded in the Shopify theme. The theme injects window.MJ_SHOPIFY (shop info)
// and window.MJ_PRODUCTS (the live catalogue) before the bundle runs. Outside
// Shopify (local dev) these are absent; the app then previews a snapshot of the
// catalogue (see data/previewCatalog.ts) with the demo checkout.
import type { Product, ProductType, ProductVideo, Shape, Metal, Style, Variant } from './data/products'

export interface InjectedVariant {
  id: number
  title: string
  price: number
  available: boolean
  /** Units in stock when Shopify tracks stock and doesn't allow overselling. */
  max?: number | null
}

/** One product exactly as snippets/mj-catalog.liquid writes it into the page. */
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
}

interface MJWindow {
  MJ_SHOPIFY?: {
    domain: string
    currency: string
    email?: string | null
    policies?: Partial<Record<'privacy' | 'refund' | 'shipping' | 'terms', string | null>>
    pages?: Partial<Record<'about' | 'contact', string | null>>
  }
  MJ_PRODUCTS?: InjectedProduct[]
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

/** Shop details the theme passes along: contact email, contact/about pages and policy pages. */
export const shopInfo = {
  email: w.MJ_SHOPIFY?.email || undefined,
  contactPage: w.MJ_SHOPIFY?.pages?.contact || undefined,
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
const STYLES: Style[] = ['Tennis', 'Statement', 'Halo', 'Pave', 'Solitaire', 'Eternity', 'Bangle', 'Minimalist', 'Three-Stone', 'Cluster']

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

const pickVideo = (p: InjectedProduct): ProductVideo | undefined => {
  const all = (p.video?.sources ?? []).filter((s) => s.url)
  const mp4 = all.filter((s) => s.format === 'mp4')
  if (mp4.length) {
    // Adaptive stream first (Safari / mobile pick it up), then one right-sized
    // MP4 for everything else: 480p on phones, 720p on larger screens.
    const want = typeof window !== 'undefined' && window.innerWidth < 700 ? 480 : 720
    const best = [...mp4].sort((a, b) => Math.abs((a.height ?? 0) - want) - Math.abs((b.height ?? 0) - want))[0]
    const hls = all.find((s) => s.format === 'm3u8')
    return {
      poster: p.video?.poster || undefined,
      sources: [
        ...(hls ? [{ src: hls.url, type: 'application/x-mpegURL' }] : []),
        { src: best.url, type: 'video/mp4' },
      ],
    }
  }
  return p.videoUrl ? { sources: [{ src: p.videoUrl, type: 'video/mp4' }] } : undefined
}

/** Map Shopify's catalogue (as injected by the theme) to the app's Product shape. */
export function toProducts(raw: InjectedProduct[]): Product[] {
  return raw.map((p): Product => {
    const variants: Variant[] = (p.variants ?? []).map((v) => ({
      id: v.id,
      label: v.title,
      price: Number(v.price) || 0,
      available: !!v.available,
      max: typeof v.max === 'number' ? v.max : undefined,
    }))
    const sellable = variants.filter((v) => v.available && v.price > 0)
    const priced = variants.filter((v) => v.price > 0).map((v) => v.price)
    const first = sellable[0] ?? variants[0]
    const multi = variants.length > 1
    return {
      id: p.handle || String(p.id),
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
      price: priced.length ? Math.min(...priced) : 0,
      available: sellable.length > 0,
      max: first?.max,
      tag: p.tag === 'New' || p.tag === 'Bestseller' ? p.tag : undefined,
      images: p.images ?? [],
      video: pickVideo(p),
      blurb: p.blurb || undefined,
      variantId: first?.id,
      optionName: multi ? p.optionName || 'Option' : undefined,
      variants: multi ? variants : undefined,
    }
  })
}

/** The live catalogue the theme injected (empty if nothing is published yet). */
export const injectedCatalog = (): Product[] => toProducts(w.MJ_PRODUCTS ?? [])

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
