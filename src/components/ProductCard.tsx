import { useState } from 'react'
import {
  PHOTO_WIDTHS,
  canBuy,
  canHover,
  cardImageFor,
  displayName,
  hoverImageFor,
  mediaBackground,
  offerLine,
  priceLabel,
  sized,
  specLine,
  srcSetFor,
  type Product,
} from '../data/products'
import { fitFor } from '../data/fit'
import { useStore } from '../store'
import { HeartIcon, PlayIcon, TurnIcon } from './Icons'
import OptionPicker, { usePicked } from './OptionPicker'
import { canTurn, startsLoading } from './Turntable'

/** Fallback width for card photos (browsers without srcset support). */
const CARD_PHOTO = 600

/**
 * How wide a card is drawn, so the browser fetches the smallest photo that stays
 * sharp: two cards a row on phones (one on the narrowest), a few a row above.
 * Matches .product-grid in global.css; other grids pass their own.
 */
export const GRID_SIZES = '(max-width: 345px) 92vw, (max-width: 560px) 47vw, (max-width: 1024px) 45vw, 340px'

/**
 * One piece, or one design with its other sizes and metals (`options`, from a Card)
 * to pick from under its name. Picking one swaps the card to that piece: its photos,
 * details, wishlist heart and quick view. Until a metal is chosen, there or for the whole
 * shop, the card says how many it comes in, not the one that happens to be on show.
 *
 * A press on the photo opens the piece's window on its photos; "360°" and "Video" open it on
 * the piece to turn by hand and on its video. "New" and the heart have a line of their own above the
 * photo, "360°" and "Video" one below it: nothing ever lies on a piece.
 */
export default function ProductCard({
  product: first,
  options = [],
  chosen = false,
  sizes = GRID_SIZES,
}: {
  product: Product
  options?: Product[]
  /** The list it is in was asked for in a certain metal (in the finder, or in the words searched for). */
  chosen?: boolean
  sizes?: string
}) {
  const { state, dispatch } = useStore()
  const [hovered, setHovered] = useState(false)
  const { product, picked, pick } = usePicked(first, options)
  const name = displayName(product)
  const wished = state.wishlist.includes(product.id)
  const base = cardImageFor(product)
  // The second photo only swaps in on mouse hover, so touch screens never download it.
  const alt = canHover ? hoverImageFor(product) : undefined
  const spec = picked || chosen || state.metal ? specLine(product) : offerLine(product)
  const openAt = (at?: 'video' | 'turn') => dispatch({ type: 'openQuick', id: product.id, at })
  const openQuick = () => openAt()

  return (
    <article className="card">
      <div
        className="card-media"
        // Only a mouse: after a tap the photo would stay as it is under the pointer.
        onPointerEnter={(e) => setHovered(e.pointerType === 'mouse')}
        onPointerLeave={() => setHovered(false)}
        onClick={openQuick}
        role="button"
        tabIndex={0}
        aria-label={`Quick view ${name}`}
        onKeyDown={(e) => {
          // Its own button (the heart) has its own keys.
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            openQuick()
          }
        }}
      >
        <span className={`card-photo ${base ? 'has-photo' : ''}`} style={{ background: mediaBackground(product) }}>
          {base && (
            <img
              src={sized(base, CARD_PHOTO)}
              srcSet={srcSetFor(base, PHOTO_WIDTHS)}
              sizes={sizes}
              alt={name}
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
          <span className={`card-quick ${hovered ? 'show' : ''}`}>Quick view</span>
        </span>
        {product.tag && (
          <span className={`card-tag ${product.tag === 'New' ? 'tag-new' : 'tag-best'}`}>{product.tag}</span>
        )}
        <button
          className={`card-heart ${wished ? 'wished' : ''}`}
          aria-label={wished ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
          onClick={(e) => {
            e.stopPropagation()
            dispatch({ type: 'toggleWish', id: product.id })
          }}
        >
          <HeartIcon size={15} filled={wished} />
        </button>
      </div>
      <div className="card-info">
        {/* Under the photo, never over the piece. There without its buttons too: the names in a row stay level. */}
        <div className="card-ways">
          {canTurn(product) && (
            <button className="card-way" aria-label={`360°: turn ${name} yourself`} {...startsLoading(product)} onClick={() => openAt('turn')}>
              <TurnIcon size={17} />
              360°
            </button>
          )}
          {product.video && (
            <button className="card-way" aria-label={`Video of ${name}`} onClick={() => openAt('video')}>
              <PlayIcon size={15} />
              Video
            </button>
          )}
        </div>
        <h3>{name}</h3>
        {spec && <p className="card-spec">{spec}</p>}
        <OptionPicker options={options} current={product} onPick={pick} />
        <div className="card-foot">
          <span className={`card-price ${product.price > 0 ? '' : 'on-request'}`}>{priceLabel(product)}</span>
          {canBuy(product) ? (
            // Pieces with options or a ring size / length are chosen in their window first.
            product.variants || fitFor(product) ? (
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
