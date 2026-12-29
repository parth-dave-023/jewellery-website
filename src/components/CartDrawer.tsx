import {
  PRODUCTS,
  canBuy,
  cardImageFor,
  mediaBackground,
  priceLabel,
  sized,
  specLine,
} from '../data/products'
import { fitFor } from '../data/fit'
import { chargedPrice, currencyName, formatPrice, formatSum } from '../currency'
import { shopCurrency } from '../shopify'
import { useStore } from '../store'
import { CloseIcon, HeartIcon } from './Icons'

/** Under a total in the visitor's currency: what checkout charges, which is always in the shop's own. */
export function PayNote({ className }: { className: string }) {
  const charged = chargedPrice(useStore().subtotal)
  return charged && <p className={className}>You pay in {currencyName(shopCurrency)} at checkout: {charged}</p>
}

export function WishlistPanel() {
  const { state, dispatch } = useStore()
  if (!state.wishlistOpen) return null
  const items = state.wishlist
    .map((id) => PRODUCTS.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))

  return (
    <div className="overlay right" onClick={() => dispatch({ type: 'setWishlistPanel', open: false })}>
      <aside className="drawer slide-in" onClick={(e) => e.stopPropagation()} aria-label="Wishlist">
        <div className="drawer-head">
          <h2>Saved pieces ({items.length})</h2>
          <button className="icon-btn" aria-label="Close wishlist" onClick={() => dispatch({ type: 'setWishlistPanel', open: false })}>
            <CloseIcon />
          </button>
        </div>
        <div className="drawer-body">
          {items.length === 0 && (
            <div className="drawer-empty">
              <HeartIcon size={26} strokeWidth={1.1} />
              <p>Nothing saved yet</p>
              <span className="drawer-empty-sub">Tap the heart on any piece to keep it here.</span>
            </div>
          )}
          {items.map((p) => {
            const photo = cardImageFor(p)
            return (
              <div key={p.id} className="line-item">
                <button
                  className="line-media"
                  style={{ background: mediaBackground(p) }}
                  onClick={() => dispatch({ type: 'openQuick', id: p.id })}
                  aria-label={`View ${p.name}`}
                >
                  {photo && <img src={sized(photo, 200)} alt="" onError={(e) => { e.currentTarget.style.opacity = '0' }} />}
                </button>
                <div className="line-info">
                  <span className="line-name">{p.name}</span>
                  <span className="line-spec">{specLine(p)}</span>
                  <div className="line-row">
                    <span className="line-price">{priceLabel(p)}</span>
                    {canBuy(p) &&
                      (p.variants || fitFor(p) ? (
                        <button className="btn-outline small" onClick={() => dispatch({ type: 'openQuick', id: p.id })}>
                          Select
                        </button>
                      ) : (
                        <button className="btn-outline small" onClick={() => dispatch({ type: 'addToCart', id: p.id })}>
                          Add to bag
                        </button>
                      ))}
                  </div>
                </div>
                <button className="line-remove" onClick={() => dispatch({ type: 'toggleWish', id: p.id })}>
                  Remove
                </button>
              </div>
            )
          })}
        </div>
      </aside>
    </div>
  )
}

export default function CartDrawer() {
  const { state, dispatch, cartProducts, cartCount, total, isShopify, checkout } = useStore()
  if (!state.drawerOpen) return null

  return (
    <div className="overlay right" onClick={() => dispatch({ type: 'setDrawer', open: false })}>
      <aside className="drawer slide-in" onClick={(e) => e.stopPropagation()} aria-label="Shopping bag">
        <div className="drawer-head">
          <h2>Your bag ({cartCount})</h2>
          <button className="icon-btn" aria-label="Close bag" onClick={() => dispatch({ type: 'setDrawer', open: false })}>
            <CloseIcon />
          </button>
        </div>
        <div className="drawer-body">
          {cartProducts.length === 0 && (
            <div className="drawer-empty">
              <p>Your bag is empty</p>
              <button className="btn-outline" onClick={() => dispatch({ type: 'setDrawer', open: false })}>
                Keep shopping
              </button>
            </div>
          )}
          {cartProducts.map(({ key, product: p, variant, fit, qty, price, max }) => {
            const photo = cardImageFor(p)
            return (
              <div key={key} className="line-item">
                <div className="line-media" style={{ background: mediaBackground(p) }}>
                  {photo && <img src={sized(photo, 200)} alt="" onError={(e) => { e.currentTarget.style.opacity = '0' }} />}
                </div>
                <div className="line-info">
                  <span className="line-name">{p.name}</span>
                  <span className="line-spec">{[variant?.label, specLine(p)].filter(Boolean).join(' · ')}</span>
                  {fit && <span className="line-spec line-fit">{fit.name}: {fit.value}</span>}
                  <div className="line-row">
                    <span className="stepper">
                      <button aria-label="Decrease quantity" onClick={() => dispatch({ type: 'changeQty', key, delta: -1 })}>−</button>
                      <span>{qty}</span>
                      <button
                        aria-label="Increase quantity"
                        disabled={max !== undefined && qty >= max}
                        onClick={() => dispatch({ type: 'changeQty', key, delta: 1 })}
                      >
                        +
                      </button>
                    </span>
                    <span className="line-price">{formatSum([{ price, qty }])}</span>
                  </div>
                </div>
                <button className="line-remove" onClick={() => dispatch({ type: 'removeItem', key })}>
                  Remove
                </button>
              </div>
            )
          })}
        </div>
        {cartProducts.length > 0 && (
          <div className="drawer-foot">
            <div className="foot-row total">
              <span>Subtotal</span>
              <span>{formatSum(cartProducts)}</span>
            </div>
            <PayNote className="foot-note pay" />
            {/* On the store this is always the real note; the demo total is for local previews only. */}
            {!import.meta.env.DEV || isShopify ? (
              <p className="foot-note">Taxes &amp; shipping calculated at checkout</p>
            ) : (
              <div className="foot-row">
                <span>Total (incl. tax)</span>
                <span>{formatPrice(total)}</span>
              </div>
            )}
            <button className="btn-ink block" onClick={checkout} disabled={state.checkingOut} aria-busy={state.checkingOut}>
              {state.checkingOut ? 'Opening checkout…' : 'Checkout'}
            </button>
            {state.checkoutError && (
              <p className="checkout-error" role="alert">
                {state.checkoutError}
              </p>
            )}
            <button className="btn-outline block" onClick={() => dispatch({ type: 'go', view: 'cart' })}>
              View full bag
            </button>
          </div>
        )}
      </aside>
    </div>
  )
}
