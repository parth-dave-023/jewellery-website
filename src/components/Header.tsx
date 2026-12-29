import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { NEW_ARRIVALS, PRODUCTS, displayName, matchesSearch, priceLabel, specLine, toCards } from '../data/products'
import { isShopify } from '../shopify'
import { asset } from '../shopifyAssets'
import { nativeHtml } from '../native'
import { useContactLink } from './ContactForm'
import CurrencyPicker from './CurrencyPicker'
import { SearchIcon, AccountIcon, HeartIcon, BagIcon, CloseIcon, MailIcon, MenuIcon } from './Icons'
import Menu from './Menu'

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
            placeholder="Search halo ring, oval, yellow gold…"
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

/**
 * On Shopify the theme writes this banner and header into the page as plain HTML
 * (snippets/mj-shell.liquid on the `shopify` branch) so they show before the app has
 * loaded; the app then takes those elements over. Change the markup here and there
 * together: same elements, classes, text and image addresses (the cat mark is the
 * theme's mj-cat.png). The menu behind the "Menu" button is the app's alone (Menu.tsx).
 *
 * Phones have room for the menu, the currency, search and the bag beside the logo; there
 * the account and the saved pieces are in the menu.
 */
export default function Header() {
  const { state, dispatch, cartCount, goToSection } = useStore()
  const contactLink = useContactLink()
  const home = () => {
    if (nativeHtml) window.location.href = '/'
    else dispatch({ type: 'go', view: 'shop' })
  }

  return (
    <>
      {/* The top banner: this season's new pieces, and the way to write to the shop on every page. */}
      <div className="announce">
        {NEW_ARRIVALS.length > 0 && (
          <a
            className="announce-new"
            href="/#new"
            onClick={(e) => {
              if (nativeHtml) return
              e.preventDefault()
              goToSection('new')
            }}
          >
            New pieces this season <span aria-hidden>→</span>
          </a>
        )}
        <a className="announce-contact" {...contactLink}>
          <MailIcon />
          <span>Contact us</span>
        </a>
      </div>
      <header className="header">
        <div className="header-inner">
          <div className="header-start">
            <button
              className="menu-btn"
              aria-label="Menu"
              aria-haspopup="dialog"
              aria-expanded={state.menuOpen}
              onClick={() => dispatch({ type: 'setMenu', open: true })}
            >
              <MenuIcon />
              <span aria-hidden>Menu</span>
            </button>
            <CurrencyPicker />
          </div>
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
              <a className="icon-btn wide-only" aria-label="Your account" href="/account">
                <AccountIcon />
              </a>
            )}
            <button
              className="icon-btn wide-only"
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
      </header>
      <Menu />
      <SearchOverlay />
    </>
  )
}
