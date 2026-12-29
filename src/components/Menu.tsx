import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { CATEGORY_TILES, IN_MOTION } from '../data/content'
import {
  CARAT_BUCKETS,
  METALS,
  METAL_DOTS,
  NEW_ARRIVALS,
  PRODUCTS,
  SHAPES,
  STYLES,
  cardImageFor,
  countCards,
  priceBands,
  shopLink,
  sized,
  styleLabel,
  type Filters,
} from '../data/products'
import { nativeHtml } from '../native'
import { isShopify, shopInfo } from '../shopify'
import { useStore } from '../store'
import { useContactLink } from './ContactForm'
import DiamondIcon from './DiamondIcon'
import { CloseIcon } from './Icons'

/**
 * The shop's menu: what the "Menu" button at the left of the logo opens, on every
 * screen size. Every way into the shop is on show at once, nothing folded away behind a
 * second tap: a wide sheet in columns on laptops and tablets, one column to scroll on
 * phones (styles: "Menu" in global.css). Each group appears only when the catalogue has
 * something in it, so no choice ever leads to an empty page.
 */
export default function Menu() {
  const { state } = useStore()
  return state.menuOpen ? <OpenMenu /> : null
}

const newTab = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey

function Group({ area, title, children }: { area: string; title: string; children: ReactNode }) {
  return (
    <section className={`menu-group menu-${area}`} aria-label={title}>
      <h3 className="menu-title">{title}</h3>
      {children}
    </section>
  )
}

function OpenMenu() {
  const { state, dispatch, shopWithFilters, goToSection } = useStore()
  const contactLink = useContactLink()
  const box = useRef<HTMLDivElement>(null)
  const bands = priceBands()
  const close = () => dispatch({ type: 'setMenu', open: false })
  const [headerTop] = useState(() => Math.max(0, document.querySelector('.header')?.getBoundingClientRect().top ?? 0))

  /* Real links, so they also work in a new tab and from the policy and contact pages. */
  const shop = (filters: Partial<Filters>) => ({
    href: shopLink(filters),
    onClick: (e: MouseEvent) => {
      if (nativeHtml || newTab(e)) return
      e.preventDefault()
      shopWithFilters(filters)
    },
  })
  const section = (id: string) => ({
    href: `/#${id}`,
    onClick: (e: MouseEvent) => {
      if (nativeHtml || newTab(e)) return
      e.preventDefault()
      goToSection(id)
    },
  })

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    box.current!.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return close()
      if (e.key !== 'Tab') return
      // Tab goes round inside the menu.
      const stops = [...box.current!.querySelectorAll<HTMLElement>('a[href], button')]
      const at = stops.indexOf(document.activeElement as HTMLElement)
      if (e.shiftKey ? at <= 0 : at === stops.length - 1) {
        e.preventDefault()
        stops[e.shiftKey ? stops.length - 1 : 0].focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      opener?.focus({ preventScroll: true })
    }
  }, [])

  return (
    <div className="overlay menu-overlay" style={{ '--menu-top': `${headerTop}px` } as CSSProperties} onClick={close}>
      <div
        id="menu"
        className="menu"
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="menu-head">
          <button className="menu-btn" aria-label="Close menu" onClick={close}>
            <CloseIcon size={19} />
            <span aria-hidden>Close</span>
          </button>
        </div>
        <nav className="menu-grid" aria-label="Shop">
          <Group area="shop" title="Shop">
            <a className="menu-line" {...shop({})}>
              <span className="menu-name">Shop all</span>
              <span className="menu-count">{countCards(PRODUCTS)}</span>
            </a>
            {NEW_ARRIVALS.length > 0 && (
              <a className="menu-line" {...section('new')}>
                <span className="menu-name">New this season</span>
                <span className="menu-count">{countCards(NEW_ARRIVALS)}</span>
              </a>
            )}
            <div className="menu-cats">
              {CATEGORY_TILES.map(({ type, count, menuPiece }) => (
                <a key={type} className="menu-line" {...shop({ types: [type] })}>
                  <img src={sized(cardImageFor(menuPiece)!, 200)} alt="" width={52} height={52} decoding="async" />
                  <span className="menu-name">{type}</span>
                  <span className="menu-count">{count}</span>
                </a>
              ))}
            </div>
          </Group>

          {SHAPES.length > 0 && (
            <Group area="shape" title="Shop by shape">
              <div className="menu-shapes">
                {SHAPES.map((s) => (
                  <a key={s} className="menu-gem" {...shop({ shapes: [s] })}>
                    <DiamondIcon shape={s} size={66} />
                    <span>{s}</span>
                  </a>
                ))}
              </div>
            </Group>
          )}

          {METALS.length > 0 && (
            <Group area="colour" title={METALS.every((m) => m.endsWith('Gold')) ? 'Shop by gold colour' : 'Shop by metal'}>
              <div className="menu-links">
                {METALS.map((m) => (
                  <a key={m} className="menu-link" {...shop({ metals: [m] })}>
                    <span className="metal-dot" style={{ background: METAL_DOTS[m] }} />
                    {m}
                  </a>
                ))}
              </div>
            </Group>
          )}

          {CARAT_BUCKETS.length > 0 && (
            <Group area="carat" title="Shop by carat">
              <div className="menu-links two">
                {CARAT_BUCKETS.map((b) => (
                  <a key={b.value} className="menu-link" {...shop({ carats: [b.value] })}>
                    {b.label}
                  </a>
                ))}
              </div>
            </Group>
          )}

          <Group area="price" title="Shop by price">
            <div className="menu-links">
              {bands.map((b) => (
                <a key={b.min} className="menu-link" {...shop({ priceMin: b.min, priceMax: b.max })}>
                  {b.label}
                </a>
              ))}
              {/* No piece has its price yet: they are given on request. */}
              {bands.length === 0 && (
                <a className="menu-link" {...contactLink}>
                  Ask us for a price
                </a>
              )}
            </div>
          </Group>

          {STYLES.length > 0 && (
            <Group area="style" title="Shop by style">
              <div className="menu-styles">
                {STYLES.map((s) => (
                  <a key={s} className="menu-link" {...shop({ styles: [s] })}>
                    {styleLabel(s)}
                  </a>
                ))}
              </div>
            </Group>
          )}

          <Group area="more" title="More">
            <div className="menu-links">
              {IN_MOTION.length > 1 && (
                <a className="menu-link" {...section('films')}>
                  See it move
                </a>
              )}
              <a className="menu-link" {...section('moodboard')}>
                Moodboard
              </a>
              <a className="menu-link" {...section('faq')}>
                Questions
              </a>
              {shopInfo.aboutPage && (
                <a className="menu-link" href={shopInfo.aboutPage}>
                  About us
                </a>
              )}
              <button className="menu-link" onClick={() => dispatch({ type: 'setWishlistPanel', open: true })}>
                Saved pieces{state.wishlist.length > 0 && ` (${state.wishlist.length})`}
              </button>
              {isShopify && (
                <a className="menu-link" href="/account">
                  Your account
                </a>
              )}
            </div>
            <a className="btn-ink menu-contact" {...contactLink}>
              Contact us
            </a>
          </Group>
        </nav>
      </div>
    </div>
  )
}
