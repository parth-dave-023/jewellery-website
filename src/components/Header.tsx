import { useLayoutEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { EMPTY_FILTERS, NEW_ARRIVALS, displayName, namesMetal, offerLine, piecesIn, priceLabel, specLine, toCards } from '../data/products'
import { isShopify } from '../shopify'
import { asset } from '../shopifyAssets'
import { nativeHtml } from '../native'
import { useContactLink } from './ContactForm'
import CurrencyPicker from './CurrencyPicker'
import { SearchIcon, AccountIcon, HeartIcon, BagIcon, CloseIcon, MailIcon, MenuIcon } from './Icons'
import Menu from './Menu'
import { useWindow } from './useWindow'

/** Pieces listed under the search box; "See all" opens the rest in the collection. */
const SEARCH_HITS = 7

function SearchOverlay() {
  const { state, dispatch, shopWithFilters } = useStore()
  const [q, setQ] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const close = () => dispatch({ type: 'setSearch', open: false })

  useWindow(box, close)
  // At once, still part of the tap: only then does an iPhone bring up its keyboard.
  useLayoutEffect(() => field.current!.focus({ preventScroll: true }), [])

  const query = q.trim()
  // A design in several sizes or metals is listed once (its window offers the rest).
  const found = query ? toCards(piecesIn({ ...EMPTY_FILTERS, query }, state.metal)) : []
  const seeAll = () => {
    // On a Shopify content page the collection isn't there: go to it, already searched.
    if (nativeHtml) {
      window.location.href = `/search?q=${encodeURIComponent(query)}`
      return
    }
    close()
    shopWithFilters({ query })
  }

  return (
    <div className="search-overlay" onClick={close}>
      <div className="search-panel rise" role="dialog" aria-modal="true" aria-label="Search" tabIndex={-1} ref={box} onClick={(e) => e.stopPropagation()}>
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
            ref={field}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search halo ring, oval, yellow gold…"
            aria-label="Search products"
            enterKeyHint="search"
          />
          <button type="button" className="icon-btn" aria-label="Close search" onClick={close}>
            <CloseIcon size={16} />
          </button>
        </form>
        {query && (
          <ul className="search-results">
            {found.slice(0, SEARCH_HITS).map(({ key, product: p }) => (
              <li key={key}>
                <button onClick={() => dispatch({ type: 'openQuick', id: p.id })}>
                  <span className="search-name">{displayName(p)}</span>
                  <span className="search-spec">{state.metal || namesMetal(query, p) ? specLine(p) : offerLine(p)}</span>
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
            <span className="wm-by">
              by <b>D<i>A</i>VE’S</b>
            </span>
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
      {state.searchOpen && <SearchOverlay />}
    </>
  )
}
