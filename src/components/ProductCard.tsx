import { useState } from 'react'
import {
  PHOTO_WIDTHS,
  canBuy,
  canHover,
  cardImageFor,
  hoverImageFor,
  mediaBackground,
  priceLabel,
  sized,
  specLine,
  srcSetFor,
  type Product,
} from '../data/products'
import { useStore } from '../store'
import { HeartIcon } from './Icons'

/** Fallback width for card photos (browsers without srcset support). */
const CARD_PHOTO = 600

/**
 * How wide a card is drawn, so the browser fetches the smallest photo that stays
 * sharp: two cards a row on phones (one on the narrowest), a few a row above.
 * Matches .product-grid in global.css; other grids pass their own.
 */
export const GRID_SIZES = '(max-width: 345px) 92vw, (max-width: 560px) 47vw, (max-width: 1024px) 45vw, 340px'

export default function ProductCard({ product, sizes = GRID_SIZES }: { product: Product; sizes?: string }) {
  const { state, dispatch } = useStore()
  const [hovered, setHovered] = useState(false)
  const wished = state.wishlist.includes(product.id)
  const base = cardImageFor(product)
  // The second photo only swaps in on mouse hover, so touch screens never download it.
  const alt = canHover ? hoverImageFor(product) : undefined
  const spec = specLine(product)
  const openQuick = () => dispatch({ type: 'openQuick', id: product.id })

  return (
    <article className="card">
      <div
        className={`card-media ${base ? 'has-photo' : ''}`}
        style={{ background: mediaBackground(product) }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={openQuick}
        role="button"
        tabIndex={0}
        aria-label={`Quick view ${product.name}`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            openQuick()
          }
        }}
      >
        {base && (
          <img
            src={sized(base, CARD_PHOTO)}
            srcSet={srcSetFor(base, PHOTO_WIDTHS)}
            sizes={sizes}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className={`${hovered ? 'zoomed' : ''} ${alt && hovered ? 'fade-out' : ''}`}
            onError={(e) => {
              e.currentTarget.style.opacity = '0'
            }}
          />
        )}
        {alt && (
          <img
            src={sized(alt, CARD_PHOTO)}
            srcSet={srcSetFor(alt, PHOTO_WIDTHS)}
            sizes={sizes}
            alt=""
            aria-hidden
            loading="lazy"
            decoding="async"
            className={`card-hover-img ${hovered ? 'show zoomed' : ''}`}
          />
        )}
        {product.video && (
          <span className="card-video-tag" aria-hidden>
            <svg width="8" height="9" viewBox="0 0 12 14" aria-hidden="true"><path d="M1 1l10 6-10 6z" fill="currentColor" /></svg>
            VIDEO
          </span>
        )}
        {product.tag && (
          <span className={`card-tag ${product.tag === 'New' ? 'tag-new' : 'tag-best'}`}>{product.tag}</span>
        )}
        <button
          className={`card-heart ${wished ? 'wished' : ''}`}
          aria-label={wished ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          onClick={(e) => {
            e.stopPropagation()
            dispatch({ type: 'toggleWish', id: product.id })
          }}
        >
          <HeartIcon size={15} filled={wished} />
        </button>
        <span className="card-sheen" aria-hidden data-on={hovered} />
        <span className={`card-quick ${hovered ? 'show' : ''}`}>Quick view</span>
      </div>
      <div className="card-info">
        <h3>{product.name}</h3>
        {spec && <p className="card-spec">{spec}</p>}
        <div className="card-foot">
          <span className={`card-price ${product.price > 0 ? '' : 'on-request'}`}>{priceLabel(product)}</span>
          {canBuy(product) ? (
            product.variants ? (
              <button className="btn-outline small" onClick={openQuick}>
                Select
              </button>
            ) : (
              <button className="btn-outline small" onClick={() => dispatch({ type: 'addToCart', id: product.id })}>
                Add
              </button>
            )
          ) : product.price > 0 ? (
            <button className="btn-outline small" disabled>
              Sold out
            </button>
          ) : (
            <button className="btn-outline small" onClick={openQuick}>
              View
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
