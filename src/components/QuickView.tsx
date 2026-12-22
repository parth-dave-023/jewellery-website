import { useEffect, useState } from 'react'
import {
  PRODUCTS,
  caratLabel,
  canBuy,
  displayName,
  formatPrice,
  mediaBackground,
  metalLabel,
  optionsOf,
  posterWidth,
  priceLabel,
  shapeLabel,
  sized,
  srcSetFor,
} from '../data/products'
import { fitFor } from '../data/fit'
import { shopInfo } from '../shopify'
import { useStore } from '../store'
import { CloseIcon, HeartIcon } from './Icons'
import OptionPicker from './OptionPicker'

export default function QuickView() {
  const { state, dispatch } = useStore()
  const product = state.quickViewId ? PRODUCTS.find((p) => p.id === state.quickViewId) : null

  // Media gallery: images followed by an optional video slide ('video').
  const media: string[] = product ? [...product.images, ...(product.video ? ['video'] : [])] : []
  const [active, setActive] = useState(0)
  const [variantId, setVariantId] = useState<number | null>(null)
  const [fitValue, setFitValue] = useState<string | null>(null)

  useEffect(() => {
    setActive(0)
    setVariantId(null)
    // Switching to another metal or carat of the same design keeps the ring size or
    // length already chosen; a piece opened afresh starts with none chosen.
    const next = state.quickViewId ? PRODUCTS.find((p) => p.id === state.quickViewId) : undefined
    setFitValue((v) => (next && v && fitFor(next)?.values.includes(v) ? v : null))
  }, [state.quickViewId])

  useEffect(() => {
    if (!product) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dispatch({ type: 'closeQuick' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [product, dispatch])

  if (!product) return null
  const name = displayName(product)
  const wished = state.wishlist.includes(product.id)
  const current = media[active]
  const isVideo = current === 'video'
  const poster = product.video?.poster ?? product.images[0]

  // Options (e.g. hoop sizes) become a picker once the piece can be bought;
  // until it is priced they are simply listed with the other details.
  const priced = product.price > 0
  const variant = product.variants?.find((v) => v.id === variantId)
  const needsChoice = !!product.variants && !variant
  const optionName = product.optionName ?? 'Option'
  // The ring size or length it is made to: asked for once the piece can be bought.
  const fit = priced ? fitFor(product) : undefined
  const needsFit = !!fit && !fitValue

  const specs = (
    [
      ['Metal', metalLabel(product)],
      ['Stone type', product.stone],
      ['Stones', product.stoneDetail],
      ['Stone shape', product.stoneDetail ? undefined : shapeLabel(product)],
      ['Total carat weight', product.carat !== undefined ? caratLabel(product.carat) : undefined],
      ['Metal weight', product.metalWeight !== undefined ? `${product.metalWeight.toFixed(2)} g` : undefined],
      ['Style', product.style],
      ['Category', product.type],
      [optionName, !priced ? product.variants?.map((v) => v.label).join(' · ') : undefined],
    ] as [string, string | undefined][]
  ).filter((row): row is [string, string] => !!row[1])

  return (
    <div className="overlay" onClick={() => dispatch({ type: 'closeQuick' })}>
      <div
        className={`quickview rise ${media.length ? 'has-gallery' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={name}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="icon-btn qv-close" aria-label="Close quick view" onClick={() => dispatch({ type: 'closeQuick' })}>
          <CloseIcon />
        </button>

        {media.length ? (
          <div className="qv-gallery">
            <div className="qv-stage">
              {isVideo && product.video ? (
                <video key="video" poster={poster && sized(poster, posterWidth(1200))} controls autoPlay muted loop playsInline>
                  {product.video.sources.map((s) => (
                    <source key={s.src} src={s.src} type={s.type} />
                  ))}
                </video>
              ) : (
                <img
                  key={current}
                  src={sized(current, 900)}
                  srcSet={srcSetFor(current, [600, 900, 1200, 1600])}
                  sizes="(max-width: 900px) 100vw, 50vw"
                  alt={name}
                />
              )}
            </div>
            {media.length > 1 && (
              <div className="qv-thumbs" role="tablist" aria-label="Product media">
                {media.map((m, i) => {
                  const vid = m === 'video'
                  const thumb = vid ? poster : m
                  return (
                    <button
                      key={m + i}
                      role="tab"
                      aria-selected={active === i}
                      className={`qv-thumb ${active === i ? 'on' : ''} ${vid ? 'is-video' : ''}`}
                      onClick={() => setActive(i)}
                      aria-label={vid ? 'Play product video' : `View angle ${i + 1}`}
                    >
                      {thumb && <img src={sized(thumb, 200)} alt="" loading="lazy" decoding="async" />}
                      {vid && (
                        <span className="qv-thumb-play" aria-hidden>
                          <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true"><path d="M1 1l10 6-10 6z" fill="currentColor" /></svg>
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="qv-media" style={{ background: mediaBackground(product) }} />
        )}

        <div className="qv-info">
          {product.tag && <span className={`card-tag static ${product.tag === 'New' ? 'tag-new' : 'tag-best'}`}>{product.tag}</span>}
          <h2>{name}</h2>
          <span className="qv-price">{variant && variant.price > 0 ? formatPrice(variant.price) : priceLabel(product)}</span>
          {product.blurb && <p className="qv-blurb">{product.blurb}</p>}
          <OptionPicker
            options={optionsOf(product)}
            current={product}
            onPick={(p) => dispatch({ type: 'openQuick', id: p.id })}
            layout="panel"
          />
          {priced && product.variants && (
            <div className="qv-option">
              <span className="qv-option-label">{optionName}</span>
              <div className="chip-wrap" role="radiogroup" aria-label={optionName}>
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    role="radio"
                    aria-checked={v.id === variantId}
                    className={`chip ${v.id === variantId ? 'active' : ''}`}
                    disabled={!canBuy(product, v)}
                    onClick={() => setVariantId(v.id)}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {fit && (
            <div className="qv-option">
              <label className="qv-option-label" htmlFor="qv-fit">
                {fit.name}
              </label>
              <select
                id="qv-fit"
                className={`fit-select ${fitValue ? '' : 'empty'}`}
                value={fitValue ?? ''}
                onChange={(e) => setFitValue(e.currentTarget.value || null)}
              >
                <option value="">Choose your {fit.name.toLowerCase()}</option>
                {fit.values.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          )}
          {specs.length > 0 && (
            <dl className="qv-specs">
              {specs.map(([k, v]) => (
                <div key={k} className="qv-spec-row">
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="qv-actions">
            {priced ? (
              <>
                {!product.available ? (
                  <button className="btn-ink grow" disabled>
                    Sold out
                  </button>
                ) : needsChoice ? (
                  <button className="btn-ink grow" disabled>
                    Select {optionName.toLowerCase()}
                  </button>
                ) : needsFit && fit ? (
                  <button className="btn-ink grow" disabled>
                    Select {fit.name.toLowerCase()}
                  </button>
                ) : (
                  <button
                    className="btn-ink grow"
                    onClick={() =>
                      dispatch({ type: 'addToCart', id: product.id, variantId: variant?.id, fit: fitValue ?? undefined })
                    }
                  >
                    Add to bag
                  </button>
                )}
                <button
                  className={`btn-outline square ${wished ? 'wished' : ''}`}
                  aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
                  onClick={() => dispatch({ type: 'toggleWish', id: product.id })}
                >
                  <HeartIcon size={17} filled={wished} />
                </button>
              </>
            ) : shopInfo.email ? (
              // Not priced yet: asking for the price is the main step, saving it the second.
              <>
                <a
                  className="btn-ink grow"
                  href={`mailto:${shopInfo.email}?subject=${encodeURIComponent(`Price for ${product.name}`)}`}
                >
                  Ask for the price
                </a>
                <button
                  className={`btn-outline square ${wished ? 'wished' : ''}`}
                  aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
                  aria-pressed={wished}
                  onClick={() => dispatch({ type: 'toggleWish', id: product.id })}
                >
                  <HeartIcon size={17} filled={wished} />
                </button>
              </>
            ) : (
              <button
                className={`btn-outline grow ${wished ? 'wished' : ''}`}
                aria-pressed={wished}
                onClick={() => dispatch({ type: 'toggleWish', id: product.id })}
              >
                <HeartIcon size={15} filled={wished} />
                {wished ? 'Saved to wishlist' : 'Save to wishlist'}
              </button>
            )}
          </div>
          {!priced && shopInfo.email && (
            <p className="qv-footnote">
              <span>
                Or write to us at{' '}
                <a className="text-link" href={`mailto:${shopInfo.email}`}>
                  {shopInfo.email}
                </a>
              </span>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
