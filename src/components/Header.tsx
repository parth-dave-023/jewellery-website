import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { NEW_ARRIVALS, PRODUCTS, TYPES, displayName, matchesSearch, priceLabel, specLine, toCards, type ProductType } from '../data/products'
import { isShopify, shopInfo } from '../shopify'
import { asset } from '../shopifyAssets'
import { nativeHtml } from '../native'
import { SearchIcon, AccountIcon, HeartIcon, BagIcon, CloseIcon, MailIcon } from './Icons'

/** Pieces listed under the search box; "See all" opens the rest in the collection. */
const SEARCH_HITS = 7

function SearchOverlay() {
  const { state, dispatch, shopWithFilters } = useStore()
  const [q, setQ] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (state.searchOpen) {
      setQ('')
      inputRef.current?.focus()
    }
  }, [state.searchOpen])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dispatch({ type: 'setSearch', open: false })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dispatch])

  if (!state.searchOpen) return null

  const query = q.trim()
  // A design in several sizes or metals is listed once (its window offers the rest).
  const found = query ? toCards(PRODUCTS.filter((p) => matchesSearch(p, query))) : []
  const seeAll = () => {
    // On a Shopify content page the collection isn't there: go to it, already searched.
    if (nativeHtml) {
      window.location.href = `/search?q=${encodeURIComponent(query)}`
      return
    }
    dispatch({ type: 'setSearch', open: false })
    shopWithFilters({ query })
  }

  return (
    <div className="search-overlay" onClick={() => dispatch({ type: 'setSearch', open: false })}>
      <div className="search-panel rise" onClick={(e) => e.stopPropagation()}>
        <form
          className="search-row"
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            if (found.length === 1) dispatch({ type: 'openQuick', id: found[0].product.id })
            else if (found.length > 1) seeAll()
          }}
        >
          <SearchIcon size={17} />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search bracelets, emerald, 14K yellow gold…"
            aria-label="Search products"
            enterKeyHint="search"
          />
          <button type="button" className="icon-btn" aria-label="Close search" onClick={() => dispatch({ type: 'setSearch', open: false })}>
            <CloseIcon size={16} />
          </button>
        </form>
        {query && (
          <ul className="search-results">
            {found.slice(0, SEARCH_HITS).map(({ key, product: p }) => (
              <li key={key}>
                <button onClick={() => dispatch({ type: 'openQuick', id: p.id })}>
                  <span className="search-name">{displayName(p)}</span>
                  <span className="search-spec">{specLine(p)}</span>
                  <span className="search-price">{priceLabel(p)}</span>
                </button>
              </li>
            ))}
            {found.length > SEARCH_HITS && (
              <li key="all" className="search-all">
                <button onClick={seeAll}>See all {found.length} pieces</button>
              </li>
            )}
            {found.length === 0 && <li className="search-empty">No pieces found for “{query}”</li>}
          </ul>
        )}
      </div>
    </div>
  )
}

/** Category links: real URLs (so they work from any page), handled in-app on the shop page. */
function NavLinks() {
  const { shopWithFilters } = useStore()
  const go = (e: React.MouseEvent, filters: { types?: ProductType[] }, anchor?: string) => {
    if (nativeHtml) return // on a Shopify content page: follow the real link
    e.preventDefault()
    if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    else shopWithFilters(filters)
  }
  return (
    <>
      {TYPES.map((t) => (
        <a key={t} href={`/collections/${t.toLowerCase()}`} onClick={(e) => go(e, { types: [t] })}>
          {t}
        </a>
      ))}
      {NEW_ARRIVALS.length > 0 && (
        <a href="/#new" onClick={(e) => go(e, {}, 'new')}>
          New
        </a>
      )}
    </>
  )
}

/**
 * On Shopify the theme writes this banner and header into the page as plain HTML
 * (snippets/mj-shell.liquid on the `shopify` branch) so they show before the app has
 * loaded; the app then takes those elements over. Change the markup here and there
 * together: same elements, classes, text and image addresses (the cat mark is the
 * theme's mj-cat.png).
 */
export default function Header() {
  const { state, dispatch, cartCount } = useStore()
  const home = () => {
    if (nativeHtml) window.location.href = '/'
    else dispatch({ type: 'go', view: 'shop' })
  }

  return (
    <>
      {/* The top banner: this season's new pieces, and the shop's email on every page. */}
      {(NEW_ARRIVALS.length > 0 || shopInfo.email) && (
        <div className="announce">
          {NEW_ARRIVALS.length > 0 && (
            <a
              className="announce-new"
              href="/#new"
              onClick={(e) => {
                if (nativeHtml) return
                e.preventDefault()
                if (state.view !== 'shop') dispatch({ type: 'go', view: 'shop' })
                setTimeout(() => document.getElementById('new')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
              }}
            >
              New pieces this season <span aria-hidden>→</span>
            </a>
          )}
          {shopInfo.email && (
            <a className="announce-mail" href={`mailto:${shopInfo.email}`}>
              <MailIcon />
              <span className="announce-mail-short">Email us</span>
              <span className="announce-mail-long">{shopInfo.email}</span>
            </a>
          )}
        </div>
      )}
      <header className="header">
        <div className="header-inner">
          <nav className="header-nav" aria-label="Shop">
            <NavLinks />
          </nav>
          <button className="wordmark" onClick={home} aria-label="Minimalist Jewellery by Dave’s — home">
            <img className="wm-cat" src={asset('/img/cat.png')} alt="" width={90} height={112} />
            <span className="wm-main">MINIMALIST</span>
            <span className="wm-sub">Jewellery</span>
            <span className="wm-by">by Dave’s</span>
          </button>
          <div className="header-icons">
            <button className="icon-btn" aria-label="Search" onClick={() => dispatch({ type: 'setSearch', open: true })}>
              <SearchIcon />
            </button>
            {isShopify && (
              <a className="icon-btn" aria-label="Your account" href="/account">
                <AccountIcon />
              </a>
            )}
            <button
              className="icon-btn"
              aria-label={`Wishlist, ${state.wishlist.length} saved`}
              onClick={() => dispatch({ type: 'setWishlistPanel', open: !state.wishlistOpen })}
            >
              <HeartIcon />
              {state.wishlist.length > 0 && <span className="badge">{state.wishlist.length}</span>}
            </button>
            <button
              className="icon-btn"
              aria-label={`Bag, ${cartCount} items`}
              onClick={() => dispatch({ type: 'setDrawer', open: true })}
            >
              <BagIcon />
              {cartCount > 0 && <span className="badge">{cartCount}</span>}
            </button>
          </div>
        </div>
        <nav className="header-nav-mobile" aria-label="Shop">
          <NavLinks />
        </nav>
      </header>
      <SearchOverlay />
    </>
  )
}
