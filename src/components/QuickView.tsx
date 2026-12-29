import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  PRODUCTS,
  caratLabel,
  canBuy,
  displayName,
  hasPurities,
  mediaBackground,
  metalLabel,
  optionsOf,
  posterWidth,
  priceLabel,
  purityOf,
  shapeLabel,
  sized,
  srcSetFor,
  styleLabel,
  type Product,
} from '../data/products'
import { fitFor } from '../data/fit'
import { chargedPrice, formatPrice } from '../currency'
import { fileName } from '../shopify'
import { useStore } from '../store'
import { CloseIcon, HeartIcon } from './Icons'
import OptionPicker, { pickerShows } from './OptionPicker'
import LoopVideo, { reducedMotion } from './LoopVideo'

/** What the window shows of a piece: its photos, then its film ('video') if it has one. */
const mediaOf = (p: Product): string[] => [...p.images, ...(p.video ? ['video'] : [])]

/** Which view of its piece a photo shows: the end of its file name, after the piece's code ("…-mjr2605069-2", "…-mjr2605069-worn"). */
const viewOf = (m: string): string | undefined => (m === 'video' ? m : fileName(m).match(/-mj[a-z]\d+-(\w+)$/)?.[1])

/**
 * A piece's window. The rule for it: the choices (metal, colour, carat weight, size or
 * length) and the Add to bag and wishlist buttons are always on screen together,
 * with no scrolling, on every screen from a small phone up. So the window is sized
 * to the screen, and the photos give way first: on a short phone they shrink, never
 * the buttons. The details come after the buttons, all of them in a compact list;
 * only if a screen is too small even for that does the list scroll on its own.
 *
 * Laptops: photos on the left (thumbnails under them), everything else on the right.
 * Phones and tablets: photos at the top to swipe through, everything else under them.
 */
export default function QuickView() {
  const { state, dispatch } = useStore()
  const product = state.quickViewId ? PRODUCTS.find((p) => p.id === state.quickViewId) : null

  const media = product ? mediaOf(product) : []
  const [active, setActive] = useState(0)
  /** The option chosen, by its name ("14K", or a hoop's "15 mm"). */
  const [choice, setChoice] = useState<string | null>(null)
  const [fitValue, setFitValue] = useState<string | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const settle = useRef<number | undefined>(undefined)
  const last = useRef<Product | null>(null)

  // While the window is being drawn (useLayoutEffect), not just after: a quick first tap on one
  // of the choices would be undone.
  useLayoutEffect(() => {
    // Another metal or carat of the same design stays on the same view, so the two can be
    // compared; a piece opened afresh starts on its first photo.
    const before = last.current
    const sameDesign = !!before?.group && before.group === product?.group
    const shown = sameDesign ? mediaOf(before) : []
    const view = shown[active] && viewOf(shown[active])
    last.current = product ?? null
    const at = shown.length === media.length ? active : Math.max(0, media.findIndex((m) => !!view && viewOf(m) === view))
    setActive(at)
    // The purity stays too when the gold's colour, the carat weight or silver is picked.
    const linked = product?.variants?.find((v) => v.id === state.quickVariantId)?.label
    setChoice((c) => linked ?? (sameDesign ? c : null))
    if (track.current) track.current.scrollLeft = at * track.current.clientWidth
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

  useEffect(() => () => window.clearTimeout(settle.current), [])

  if (!product) return null
  const name = displayName(product)
  const wished = state.wishlist.includes(product.id)
  const poster = product.video?.poster ?? product.images[0]

  // A gold always has a purity chosen: 14K until they pick another. Other options (e.g. hoop
  // sizes) become a picker once the piece can be bought; until it is priced they are simply
  // listed with the other details.
  const priced = product.price > 0
  const purity = purityOf(product, choice)
  const variant = purity ?? product.variants?.find((v) => v.label === choice)
  // Shown in another currency: what checkout charges, once it is clear which option they want.
  const charged = chargedPrice(variant?.price ?? (product.variants ? 0 : product.price))
  const needsChoice = !!product.variants && !variant
  const optionName = product.optionName ?? 'Option'
  // The ring size or length it is made to. Needed for the bag; while a piece has no price
  // yet it is up to them, and goes along when they ask for the price.
  const fit = fitFor(product)
  const needsFit = !!fit && !fitValue

  const options = optionsOf(product)
  const shows = pickerShows(options, product)

  // Everything about the piece that the choices above don't already say: the metal
  // and carat weight show in the picker when there is one to pick from.
  const specs = (
    [
      ['Metal', shows.metal ? undefined : metalLabel(product, purity)],
      ['Stone type', product.stone],
      ['Stones', product.stoneDetail],
      ['Stone shape', product.stoneDetail ? undefined : shapeLabel(product)],
      ['Total carat weight', !shows.carat && product.carat !== undefined ? caratLabel(product.carat) : undefined],
      ['Metal weight', product.metalWeight !== undefined ? `${product.metalWeight.toFixed(2)} g` : undefined],
      ['Style', product.style && styleLabel(product.style)],
      [optionName, !priced && !purity ? product.variants?.map((v) => v.label).join(' · ') : undefined],
    ] as [string, string | undefined][]
  ).filter((row): row is [string, string] => !!row[1])

  // Photos: the thumbnails (laptops) and swiping (phones) both move the same strip.
  const goTo = (i: number) => {
    setActive(i)
    const el = track.current
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }
  const onTrackScroll = () => {
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      const el = track.current
      if (el && el.clientWidth) setActive(Math.round(el.scrollLeft / el.clientWidth))
    }, 70)
  }

  const heart = (
    <button
      className={`btn-outline square ${wished ? 'wished' : ''}`}
      aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
      aria-pressed={wished}
      onClick={() => dispatch({ type: 'toggleWish', id: product.id })}
    >
      <HeartIcon size={17} filled={wished} />
    </button>
  )

  return (
    <div className="overlay qv-overlay" onClick={() => dispatch({ type: 'closeQuick' })}>
      <div
        className={`quickview rise ${media.length > 1 ? '' : 'one-media'}`}
        role="dialog"
        aria-modal="true"
        aria-label={name}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="icon-btn qv-close" aria-label="Close quick view" onClick={() => dispatch({ type: 'closeQuick' })}>
          <CloseIcon />
        </button>

        <div className="qv-gallery">
          <div className="qv-stage">
            {media.length ? (
              <div className="qv-track" ref={track} onScroll={onTrackScroll}>
                {media.map((m, i) => {
                  const vid = m === 'video'
                  return (
                    // Kept by place, not by photo: the photo on show stays until the next metal's has loaded.
                    <div key={i} className="qv-slide" aria-hidden={i !== active}>
                      {vid && product.video ? (
                        // The film is only loaded once its slide is the one on show.
                        i === active && product.video.part ? (
                          // One film for all metals: it plays this one's part, over and over.
                          <LoopVideo key={product.id} product={product} askedFor />
                        ) : i === active ? (
                          <video key="video" poster={poster && sized(poster, posterWidth(1200))} controls autoPlay muted loop playsInline>
                            {product.video.sources.map((s) => (
                              <source key={s.src} src={s.src} type={s.type} />
                            ))}
                          </video>
                        ) : (
                          <button type="button" className="qv-slide-film" tabIndex={-1} onClick={() => goTo(i)} aria-label="Play product video">
                            {poster && <img src={sized(poster, 900)} alt="" loading="lazy" decoding="async" />}
                            <span className="qv-thumb-play" aria-hidden>
                              <svg width="16" height="18" viewBox="0 0 12 14" aria-hidden="true"><path d="M1 1l10 6-10 6z" fill="currentColor" /></svg>
                            </span>
                          </button>
                        )
                      ) : (
                        <img
                          src={sized(m, 900)}
                          srcSet={srcSetFor(m, [600, 900, 1200, 1600])}
                          sizes="(max-width: 900px) 100vw, 50vw"
                          alt={i === 0 ? name : `${name}, view ${i + 1}`}
                          loading={i === 0 ? 'eager' : 'lazy'}
                          decoding="async"
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="qv-media" style={{ background: mediaBackground(product) }} />
            )}
            {media.length > 1 && (
              <div className="qv-dots" aria-hidden>
                {media.map((_, i) => (
                  <span key={i} className={i === active ? 'on' : ''} />
                ))}
              </div>
            )}
          </div>
          {media.length > 1 && (
            <div className="qv-thumbs" role="tablist" aria-label="Product media">
              {media.map((m, i) => {
                const vid = m === 'video'
                const thumb = vid ? poster : m
                return (
                  <button
                    key={i}
                    role="tab"
                    aria-selected={active === i}
                    className={`qv-thumb ${active === i ? 'on' : ''} ${vid ? 'is-video' : ''}`}
                    onClick={() => goTo(i)}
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

        <div className="qv-info">
          <div className="qv-head">
            <h2>{name}</h2>
            <div className="qv-price-row">
              <span className="qv-price">{variant && variant.price > 0 ? formatPrice(variant.price) : priceLabel(product)}</span>
              {charged && <span className="qv-charged">{charged} at checkout</span>}
              {product.tag && <span className={`card-tag static ${product.tag === 'New' ? 'tag-new' : 'tag-best'}`}>{product.tag}</span>}
            </div>
          </div>

          <div className="qv-choose">
            <OptionPicker
              options={options}
              current={product}
              purity={purity}
              onPick={(p, label) => {
                if (label) setChoice(label)
                if (p.id !== product.id) dispatch({ type: 'openQuick', id: p.id })
              }}
              layout="panel"
            />
            {priced && product.variants && !hasPurities(product) && (
              <div className="qv-option">
                <span className="qv-option-label">
                  {optionName}
                  {variant && <span className="opt-current">{variant.label}</span>}
                </span>
                <div className="chip-wrap" role="radiogroup" aria-label={optionName}>
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      role="radio"
                      aria-checked={v === variant}
                      className={`chip ${v === variant ? 'active' : ''}`}
                      disabled={!canBuy(product, v)}
                      onClick={() => setChoice(v.label)}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {fit && (
              <div className="qv-option qv-fit">
                <label className="qv-option-label" htmlFor="qv-fit">
                  {fit.name}
                </label>
                <select
                  id="qv-fit"
                  className={`fit-select ${fitValue ? '' : 'empty'}`}
                  value={fitValue ?? ''}
                  onChange={(e) => setFitValue(e.currentTarget.value || null)}
                >
                  {/* Short, as it sits beside its label: "Choose size", "Choose length". */}
                  <option value="">Choose {fit.name.split(' ').pop()?.toLowerCase()}</option>
                  {fit.values.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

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
                {heart}
              </>
            ) : (
              // Not priced yet: asking for the price is the main step, saving it the second.
              <>
                <button
                  className="btn-ink grow"
                  onClick={() =>
                    dispatch({ type: 'openContact', piece: product.id, variantId: variant?.id, fit: fitValue ?? undefined })
                  }
                >
                  Ask for the price
                </button>
                {heart}
              </>
            )}
          </div>

          {(specs.length > 0 || product.blurb) && (
            <div className="qv-details">
              {specs.length > 0 && (
                <dl className="qv-specs">
                  {specs.map(([k, v]) => (
                    <div key={k} className={`qv-spec ${v.length > 26 ? 'wide' : ''}`}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {product.blurb && <p className="qv-blurb">{product.blurb}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
