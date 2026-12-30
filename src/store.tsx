import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useReducer, useRef, type ReactNode } from 'react'
import {
  EMPTY_FILTERS,
  TAX_RATE,
  PRODUCTS,
  canBuy,
  filtersFromLink,
  knownMetal,
  metalFromLink,
  piecesIn,
  resolveHandle,
  seenIn,
  sortProducts,
  toCards,
  type Card,
  type Filters,
  type Metal,
  type Product,
  type ProductType,
  type SortKey,
  type Variant,
} from './data/products'
import { RING_SIZES, fitFor, fitOk } from './data/fit'
import { cameBackSent } from './contact'
import { useMoney, type Money } from './currency'
import { contactPageText, nativeHtml } from './native'
import { catalogState, isShopify, copyBagToShopifyCart, shopifyCartCount } from './shopify'

export type View = 'shop' | 'cart' | 'checkout' | 'confirmation'
export type BrowseMode = 'rail' | 'discover'

export interface CartLine {
  id: string
  /** Chosen option, for pieces that come in more than one (e.g. a hoop size). */
  variantId?: number
  /** Ring size or length the piece is made to (see data/fit.ts), e.g. "US 6½". */
  fit?: string
  qty: number
}

/** Identifies a bag line: the same piece in two sizes (or ring sizes) is two lines. */
export const lineKey = (l: { id: string; variantId?: number; fit?: string }): string =>
  l.id + (l.variantId ? `#${l.variantId}` : '') + (l.fit ? `@${l.fit}` : '')

const findLine = (l: { id: string; variantId?: number }) => {
  const product = PRODUCTS.find((p) => p.id === l.id)
  const variant = product?.variants?.find((v) => v.id === l.variantId)
  return { product, variant }
}

/**
 * The bag and the wishlist are kept in this browser (pieces and quantities only,
 * nothing about the shopper), so they survive moving between pages and coming
 * back from checkout.
 */
const SAVED_KEY = 'mj-bag-v1'
/** Set when the bag is handed to Shopify's checkout; see StoreProvider. */
const CHECKOUT_KEY = 'mj-checkout-v1'
/** The visitor's ring size, once they have picked or measured it. */
const SIZE_KEY = 'mj-ring-size-v1'
/** The metal they want to see every piece in, once they have chosen one. */
const METAL_KEY = 'mj-metal-v1'

/** This browser's own storage; blocked or full, everything still works on the page. */
export const local = {
  get: (key: string): string | null => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set: (key: string, value: string | null): void => {
    try {
      if (value === null) localStorage.removeItem(key)
      else localStorage.setItem(key, value)
    } catch {
      /* kept for this page only */
    }
  },
}

/**
 * Saved pieces that belong to a part of the catalogue that didn't load this time (a
 * dropped connection). They can't be shown, but they aren't gone from the shop, so
 * they stay in the saved bag and wishlist for the next visit.
 */
const heldBack: { cart: unknown[]; wishlist: string[] } = { cart: [], wishlist: [] }

/** The saved bag and wishlist, keeping only pieces still for sale and no more than is in stock. */
const readSaved = (): { cart: CartLine[]; wishlist: string[] } => {
  let saved: { cart?: unknown; wishlist?: unknown } | null = null
  try {
    saved = JSON.parse(local.get(SAVED_KEY) ?? 'null')
  } catch {
    saved = null
  }
  const lines = Array.isArray(saved?.cart) ? (saved.cart as Partial<CartLine>[]) : []
  const kept = lines.flatMap((l): (CartLine & { max: number })[] => {
    if (!l || typeof l.id !== 'string' || typeof l.qty !== 'number' || !(l.qty >= 1)) return []
    const variantId = typeof l.variantId === 'number' ? l.variantId : undefined
    const fit = typeof l.fit === 'string' ? l.fit : undefined
    const { product, variant } = findLine({ id: l.id, variantId })
    if (!product && catalogState !== 'whole') heldBack.cart.push(l)
    if (!product || (product.variants && !variant) || !canBuy(product, variant)) return []
    // A piece made to a size needs one of its sizes (older bags had none).
    if (!fitOk(product, fit)) return []
    const line = { id: l.id, variantId, fit: fitFor(product) ? fit : undefined }
    const max = (variant ?? product).max ?? Infinity
    const qty = Math.min(Math.floor(l.qty), max)
    return qty >= 1 ? [{ ...line, qty, max }] : []
  })
  // One line per piece and size, even if the saved bag was edited by hand.
  const cart: CartLine[] = []
  for (const { max, ...l } of kept) {
    const same = cart.find((c) => lineKey(c) === lineKey(l))
    if (same) same.qty = Math.min(same.qty + l.qty, max)
    else cart.push(l)
  }
  const ids = (Array.isArray(saved?.wishlist) ? saved.wishlist : []).filter((id): id is string => typeof id === 'string')
  const wishlist = ids.filter((id) => PRODUCTS.some((p) => p.id === id))
  if (catalogState !== 'whole') heldBack.wishlist = ids.filter((id) => !wishlist.includes(id))
  return { cart, wishlist }
}

const savedMetal = knownMetal(local.get(METAL_KEY))

const savedRingSize = (): State['ringSize'] => {
  const us = local.get(SIZE_KEY)
  return us && RING_SIZES.includes(us) ? { us } : null
}

/** The contact window (null in the state when it is closed). */
export interface ContactWindowState {
  /** The piece being asked about, if any. */
  piece?: string
  /** The option chosen for it (14K), if it comes in several. */
  variantId?: number
  /** The ring size or length chosen for it, if one was. */
  fit?: string
  /** Opens it on "Message sent": Shopify took the message on a page of its own, or after the form was closed. */
  sent?: boolean
  /** Opens it with this note under the fields: a message sent just before the form was closed didn't go. */
  note?: string
}

interface State {
  view: View
  browseMode: BrowseMode
  /** The metal every piece on the site is seen in (MetalSwitch.tsx); null: a mix of them, until they choose. */
  metal: Metal | null
  filters: Filters
  sort: SortKey
  cart: CartLine[]
  wishlist: string[]
  menuOpen: boolean
  drawerOpen: boolean
  wishlistOpen: boolean
  searchOpen: boolean
  quickViewId: string | null
  /** The option the piece's window starts on, when a link names one (…?variant=…). */
  quickVariantId?: number
  /** The piece's window starts with its video, or with the piece to turn by hand, not with its photos. */
  quickStart?: 'video' | 'turn'
  contact: ContactWindowState | null
  /** "Find your piece" (Finder.tsx), with the kind of piece if that was picked on the page. */
  finder: { type?: ProductType } | null
  /** The window that measures a ring on the screen (RingSizer.tsx). */
  sizerOpen: boolean
  /** The visitor's ring size, chosen for them on every ring. A new object each time they pick or measure it. */
  ringSize: { us: string } | null
  orderNo: string | null
  /** The bag is being handed to Shopify's checkout (the button waits meanwhile). */
  checkingOut: boolean
  /** Why the last hand-off to checkout didn't work, shown under the checkout button. */
  checkoutError: string | null
}

/** Links to share: each one opens its window over the home page. ("Find your piece" was once only for rings.) */
const LINKED: Record<string, Pick<Partial<State>, 'finder' | 'sizerOpen'>> = {
  '#find-your-piece': { finder: {} },
  '#find-your-ring': { finder: { type: 'Rings' } },
  '#ring-size': { sizerOpen: true },
}

/**
 * Shopify gives every product and collection its own URL (the admin's "View"
 * link, shared links, search engines). The storefront is a single page, so when
 * it is opened on one of those URLs it starts on that piece (in the metal and purity
 * the link names, ?variant=…) or that category, with any filters and metal the link asks for.
 */
const startFromUrl = (): Partial<State> => {
  if (typeof window === 'undefined') return {}
  const { pathname: path, search } = window.location
  const linked = path.match(/\/products\/([^/?#]+)/)?.[1]
  if (linked) {
    const handle = resolveHandle(linked)
    const variant = Number(new URLSearchParams(search).get('variant'))
    const of = PRODUCTS.filter((p) => p.handle === handle)
    const named = of.find((p) => p.variantId === variant || p.variants?.some((v) => v.id === variant))
    const product = named ?? (of.length ? seenIn(of[0], savedMetal) : undefined)
    if (product) return { quickViewId: product.id, quickVariantId: named && variant }
  }
  if (LINKED[window.location.hash]) return LINKED[window.location.hash]
  // Shopify's own search address (/search?q=…): start on the pieces that match.
  const query = /\/search$/.test(path) && new URLSearchParams(search).get('q')?.trim()
  if (query) return { filters: { ...EMPTY_FILTERS, query } }
  if (!/\/collections\//.test(path)) return {}
  return { filters: { ...EMPTY_FILTERS, ...filtersFromLink(path, search) }, metal: metalFromLink(search) ?? savedMetal }
}

const initialState: State = {
  view: 'shop',
  browseMode: 'rail',
  metal: savedMetal,
  filters: EMPTY_FILTERS,
  sort: 'featured',
  ...readSaved(),
  menuOpen: false,
  drawerOpen: false,
  wishlistOpen: false,
  searchOpen: false,
  quickViewId: null,
  // The contact page says "Message sent" in the page itself.
  contact: cameBackSent && contactPageText === null ? { sent: true } : null,
  finder: null,
  sizerOpen: false,
  ringSize: savedRingSize(),
  orderNo: null,
  checkingOut: false,
  checkoutError: null,
  ...startFromUrl(),
}

/** True while anything lies over the page: it doesn't scroll then, and nothing on it plays. */
export const pageCovered = (s: State): boolean =>
  s.menuOpen || s.drawerOpen || s.wishlistOpen || s.searchOpen || s.quickViewId !== null || s.contact !== null || s.finder !== null || s.sizerOpen

/** True when the page was opened on a collection's address, so it starts on the pieces (filtered or not). */
export const startsFiltered = initialState.filters !== EMPTY_FILTERS
/** Opened on a product or category link: the hero starts covered or scrolled past. */
export const startsDeepLinked = startsFiltered || initialState.quickViewId !== null

type FacetKind = 'types' | 'shapes' | 'carats' | 'styles'

type Action =
  | { type: 'toggleFilter'; kind: FacetKind; value: string }
  | { type: 'setFilters'; filters: Partial<Filters>; metal?: Metal }
  | { type: 'setMetal'; metal: Metal | null }
  | { type: 'setPrice'; value: number }
  | { type: 'clearFilters' }
  | { type: 'setSort'; sort: SortKey }
  | { type: 'setBrowse'; mode: BrowseMode }
  | { type: 'addToCart'; id: string; variantId?: number; fit?: string }
  | { type: 'changeQty'; key: string; delta: number }
  | { type: 'removeItem'; key: string }
  | { type: 'toggleWish'; id: string }
  | { type: 'setMenu'; open: boolean }
  | { type: 'setDrawer'; open: boolean }
  | { type: 'setWishlistPanel'; open: boolean }
  | { type: 'setSearch'; open: boolean }
  | { type: 'openQuick'; id: string; at?: 'video' | 'turn' }
  | { type: 'closeQuick' }
  | ({ type: 'openContact' } & ContactWindowState)
  | { type: 'closeContact' }
  | { type: 'openFinder'; kind?: ProductType }
  | { type: 'closeFinder' }
  | { type: 'setSizer'; open: boolean }
  | { type: 'setRingSize'; size: string | null }
  | { type: 'go'; view: View }
  | { type: 'placeOrder' }
  | { type: 'checkoutStart' }
  | { type: 'checkoutFailed'; message: string }
  | { type: 'checkoutReset' }
  | { type: 'orderPlaced' }

const reducer = (s: State, a: Action): State => {
  switch (a.type) {
    case 'toggleFilter': {
      const cur = s.filters[a.kind] as string[]
      const next = cur.includes(a.value) ? cur.filter((v) => v !== a.value) : [...cur, a.value]
      return { ...s, filters: { ...s.filters, [a.kind]: next } }
    }
    case 'setFilters':
      return { ...s, view: 'shop', menuOpen: false, finder: null, sizerOpen: false, filters: { ...EMPTY_FILTERS, ...a.filters }, metal: a.metal ?? s.metal }
    case 'setMetal':
      return { ...s, metal: a.metal }
    case 'setPrice':
      return { ...s, filters: { ...s.filters, priceMin: 0, priceMax: a.value } }
    case 'clearFilters':
      return { ...s, filters: EMPTY_FILTERS }
    case 'setSort':
      return { ...s, sort: a.sort }
    case 'setBrowse':
      return { ...s, browseMode: a.mode }
    case 'addToCart': {
      // Only priced, in-stock pieces go in the bag — a piece with options needs one
      // chosen, and a piece made to a size needs its ring size or length.
      const { product, variant } = findLine(a)
      if (!product || (product.variants && !variant) || !canBuy(product, variant)) return s
      if (!fitOk(product, a.fit)) return s
      const line = { id: a.id, variantId: variant?.id, fit: fitFor(product) ? a.fit : undefined }
      const key = lineKey(line)
      const max = (variant ?? product).max ?? Infinity
      const exists = s.cart.some((c) => lineKey(c) === key)
      const cart = exists
        ? s.cart.map((c) => (lineKey(c) === key ? { ...c, qty: Math.min(c.qty + 1, max) } : c))
        : [...s.cart, { ...line, qty: 1 }]
      return { ...s, cart, checkoutError: null, drawerOpen: true, quickViewId: null, finder: null, wishlistOpen: false, searchOpen: false }
    }
    case 'changeQty': {
      const cart = s.cart
        .map((c) => {
          if (lineKey(c) !== a.key) return c
          const { product, variant } = findLine(c)
          const max = (variant ?? product)?.max ?? Infinity
          return { ...c, qty: Math.min(c.qty + a.delta, max) }
        })
        .filter((c) => c.qty > 0)
      return { ...s, cart, checkoutError: null }
    }
    case 'removeItem':
      return { ...s, cart: s.cart.filter((c) => lineKey(c) !== a.key), checkoutError: null }
    case 'toggleWish':
      return {
        ...s,
        wishlist: s.wishlist.includes(a.id)
          ? s.wishlist.filter((w) => w !== a.id)
          : [...s.wishlist, a.id],
      }
    case 'setMenu':
      return { ...s, menuOpen: a.open }
    case 'setDrawer':
      return { ...s, drawerOpen: a.open, wishlistOpen: false, menuOpen: false }
    case 'setWishlistPanel':
      return { ...s, wishlistOpen: a.open, drawerOpen: false, menuOpen: false }
    case 'setSearch':
      return { ...s, searchOpen: a.open, menuOpen: false }
    // Over "Find your piece" too, which is there again when the piece's window closes.
    case 'openQuick':
      return { ...s, quickViewId: a.id, quickVariantId: undefined, quickStart: a.at, contact: null, menuOpen: false, drawerOpen: false, wishlistOpen: false, searchOpen: false }
    case 'closeQuick':
      return { ...s, quickViewId: null }
    case 'openContact':
      return {
        ...s,
        contact: { piece: a.piece, variantId: a.variantId, fit: a.fit, sent: a.sent, note: a.note },
        quickViewId: null,
        menuOpen: false,
        drawerOpen: false,
        wishlistOpen: false,
        searchOpen: false,
      }
    case 'closeContact':
      return { ...s, contact: null }
    case 'openFinder':
      return { ...s, finder: { type: a.kind }, sizerOpen: false, quickViewId: null, contact: null, menuOpen: false, drawerOpen: false, wishlistOpen: false, searchOpen: false }
    case 'closeFinder':
      return { ...s, finder: null }
    case 'setSizer':
      return { ...s, sizerOpen: a.open, menuOpen: false }
    case 'setRingSize':
      return { ...s, ringSize: a.size ? { us: a.size } : null }
    case 'go':
      return { ...s, view: a.view, finder: null, sizerOpen: false, menuOpen: false, drawerOpen: false, wishlistOpen: false, quickViewId: null, searchOpen: false }
    case 'placeOrder': {
      // Demo checkout only (local previews); real orders are placed in Shopify's checkout.
      if (!import.meta.env.DEV) return s
      const orderNo = 'MJ-' + Math.floor(100000 + Math.random() * 900000)
      return { ...s, view: 'confirmation', orderNo, cart: [], drawerOpen: false }
    }
    case 'checkoutStart':
      return { ...s, checkingOut: true, checkoutError: null }
    case 'checkoutFailed':
      return { ...s, checkingOut: false, checkoutError: a.message }
    case 'checkoutReset':
      return { ...s, checkingOut: false }
    case 'orderPlaced':
      return { ...s, cart: [], checkingOut: false, checkoutError: null }
  }
}

export interface Store {
  state: State
  dispatch: (a: Action) => void
  /* derived */
  results: Product[]
  /** The results as cards: a design in several sizes or metals is one card. */
  cards: Card[]
  cartCount: number
  subtotal: number
  tax: number
  total: number
  cartProducts: {
    key: string
    product: Product
    /** The chosen option, when the piece has options. */
    variant?: Variant
    /** The ring size or length it is made to, e.g. { name: 'Ring size', value: 'US 6½' }. */
    fit?: { name: string; value: string }
    qty: number
    /** Unit price of this line. */
    price: number
    /** Most that can be ordered, when Shopify tracks stock for it. */
    max?: number
  }[]
  activeChipCount: number
  /** True when running inside the Shopify theme (real catalogue + checkout). */
  isShopify: boolean
  /** The currency prices are shown in. */
  money: Money
  /* helpers */
  scrollToShop: () => void
  /** Go to the pieces that pass these filters, all seen in this metal if one is named. */
  shopWithFilters: (filters: Partial<Filters>, metal?: Metal) => void
  /** Go to a section of the home page (#new, #films…) from anywhere on the site. */
  goToSection: (id: string) => void
  /** Proceed to checkout: Shopify's hosted checkout when live, else the demo flow. */
  checkout: () => void
}

const StoreContext = createContext<Store | null>(null)

export const scrollToShopEl = () => {
  document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** Jump to a section of the page (#films, #faq…). The lower sections are only drawn
 *  once the visitor scrolls near them ("Lighter first paint" in global.css), so until
 *  then their height is a guess and a jump past them lands short, badly so on phones.
 *  Drawing them in full first makes the jump land exactly. */
export const scrollToSection = (
  id: string,
  behavior: ScrollBehavior = 'smooth',
  block: ScrollLogicalPosition = 'start',
) => {
  const el = document.getElementById(id)
  if (!el) return
  document.documentElement.classList.add('draw-all')
  el.scrollIntoView({ behavior, block })
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const money = useMoney()
  const handingOff = useRef(false)

  useEffect(() => {
    // Back on the shop after the bag went to checkout: Shopify empties its cart
    // once the order is placed, so an empty Shopify cart means the bag has been
    // bought (or the cart has expired) and it is emptied too, instead of offering
    // the same pieces again. If Shopify's cart still holds them, checkout was left
    // unfinished and the bag stays as it was.
    const checkForPlacedOrder = () => {
      if (!isShopify || !local.get(CHECKOUT_KEY)) return
      void shopifyCartCount().then((count) => {
        if (count !== 0) return
        local.set(CHECKOUT_KEY, null)
        dispatch({ type: 'orderPlaced' })
      })
    }
    checkForPlacedOrder()

    // The browser's Back button can bring this page back exactly as it was left,
    // checkout button still waiting: free it again and check the same way.
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return
      handingOff.current = false
      dispatch({ type: 'checkoutReset' })
      checkForPlacedOrder()
    }
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])

  // Keep the bag, the wishlist, the ring size and the metal in this browser whenever they change: as part of the tap itself
  // (useLayoutEffect), so nothing is lost when the page is left straight after it.
  useLayoutEffect(() => {
    const cart = [...state.cart, ...heldBack.cart]
    const wishlist = [...state.wishlist, ...heldBack.wishlist]
    local.set(SAVED_KEY, JSON.stringify({ cart, wishlist }))
  }, [state.cart, state.wishlist])

  useLayoutEffect(() => local.set(SIZE_KEY, state.ringSize?.us ?? null), [state.ringSize])
  useLayoutEffect(() => local.set(METAL_KEY, state.metal), [state.metal])

  // The links to share, opened in a tab that shows the shop already: the page doesn't load again then.
  useEffect(() => {
    const follow = () => {
      const opens = LINKED[window.location.hash]
      if (opens?.finder) dispatch({ type: 'openFinder', kind: opens.finder.type })
      if (opens?.sizerOpen) dispatch({ type: 'setSizer', open: true })
    }
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [])

  // Once its window is closed the address lets go of it: reloading the page, or sharing it
  // later, doesn't open it again.
  useLayoutEffect(() => {
    const { hash, pathname, search } = window.location
    const opens = LINKED[hash]
    if (opens && !(opens.finder ? state.finder : state.sizerOpen)) window.history.replaceState(window.history.state, '', pathname + search)
  }, [state.finder, state.sizerOpen])

  const store = useMemo<Store>(() => {
    const results = sortProducts(piecesIn(state.filters, state.metal), state.sort)
    const cartProducts = state.cart.flatMap((c) => {
      const { product, variant } = findLine(c)
      if (!product) return []
      const price = variant?.price ?? product.price
      const fitName = fitFor(product)?.name
      const fit = fitName && c.fit ? { name: fitName, value: c.fit } : undefined
      return [{ key: lineKey(c), product, variant, fit, qty: c.qty, price, max: (variant ?? product).max }]
    })
    const subtotal = cartProducts.reduce((sum, { price, qty }) => sum + price * qty, 0)
    const tax = Math.round(subtotal * TAX_RATE)
    const f = state.filters
    const activeChipCount =
      f.types.length + f.shapes.length + f.carats.length + f.styles.length +
      (f.priceMin > 0 || f.priceMax < EMPTY_FILTERS.priceMax ? 1 : 0) + (f.query ? 1 : 0)

    const shopWithFilters = (filters: Partial<Filters>, metal?: Metal) => {
      dispatch({ type: 'setFilters', filters, metal })
      // let the shop view mount before scrolling
      setTimeout(scrollToShopEl, 60)
    }

    const goToSection = (id: string) => {
      // On a Shopify content page (a policy, the contact page) the home page isn't there.
      if (nativeHtml) {
        window.location.href = `/#${id}`
        return
      }
      dispatch({ type: 'go', view: 'shop' })
      setTimeout(() => scrollToSection(id), 60)
    }

    const checkout = () => {
      // Local previews only (`npm run dev` without the theme): the demo checkout.
      if (import.meta.env.DEV && !isShopify) {
        dispatch({ type: 'go', view: 'checkout' })
        return
      }
      // One hand-off at a time: a second click while the bag is being copied
      // into Shopify's cart could add every piece twice.
      if (handingOff.current) return
      handingOff.current = true
      dispatch({ type: 'checkoutStart' })
      void copyBagToShopifyCart(
        cartProducts.map(({ product, variant, fit, qty }) => ({
          variantId: variant?.id ?? product.variantId,
          qty,
          // Kept with the order line, so the ring size or length reaches the order.
          properties: fit ? { [fit.name]: fit.value } : undefined,
        })),
      ).then((problem) => {
        if (problem) {
          handingOff.current = false
          dispatch({ type: 'checkoutFailed', message: problem })
          return
        }
        local.set(CHECKOUT_KEY, String(Date.now()))
        window.location.assign('/checkout')
      })
    }

    return {
      state,
      dispatch,
      results,
      cards: toCards(results, state.sort !== 'featured'),
      cartCount: state.cart.reduce((sum, c) => sum + c.qty, 0),
      subtotal,
      tax,
      total: subtotal + tax,
      cartProducts,
      activeChipCount,
      isShopify,
      money,
      scrollToShop: scrollToShopEl,
      shopWithFilters,
      goToSection,
      checkout,
    }
    // A new currency draws everything that shows a price again (formatPrice reads it).
  }, [state, money])

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used within StoreProvider')
  return ctx
}
