import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  PRODUCTS,
  caratLabel,
  canBuy,
  displayName,
  hasPurities,
  mediaBackground,
  metalLabel,
  optionsOf,
  priceLabel,
  purityOf,
  shapeLabel,
  sized,
  srcSetFor,
  styleLabel,
  type Product,
} from '../data/products'
import { RING_SIZES, fitFor } from '../data/fit'
import { chargedPrice, formatPrice } from '../currency'
import { fileName } from '../shopify'
import { useStore } from '../store'
import { ArrowIcon, CloseIcon, HeartIcon, PlayIcon, TurnIcon } from './Icons'
import OptionPicker, { pickerShows } from './OptionPicker'
import { reducedMotion } from './LoopVideo'
import PieceFilm, { FilmStill } from './PieceFilm'
import { useSizerLink } from './RingSizer'
import Turntable, { canTurn, startsLoading } from './Turntable'
import { useWindow } from './useWindow'

/** What lies side by side in the window: its photos, and its video after them. (To turn it by hand takes the place of them all.) */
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
 *
 * "Video" shows its film where the photos are, and "360°" the piece itself, to turn by hand:
 * the same two words as on the cards, which open the window right there. Its metals and
 * everything else stay where they are, and another metal stays on the same view.
 */
export default function QuickView() {
  const { state } = useStore()
  const product = state.quickViewId && PRODUCTS.find((p) => p.id === state.quickViewId)
  return product ? <OpenPiece product={product} /> : null
}

function OpenPiece({ product }: { product: Product }) {
  const { state, dispatch } = useStore()
  const sizer = useSizerLink()
  const box = useRef<HTMLDivElement>(null)
  useWindow(box, () => dispatch({ type: 'closeQuick' }), state.sizerOpen)

  const media = mediaOf(product)
  /** The video's place among them; -1: it has none. */
  const film = media.indexOf('video')
  const [active, setActive] = useState(0)
  /** The piece is there to turn by hand, in place of its photos and its video. */
  const [turning, setTurning] = useState(false)
  const view = turning ? 'turn' : active === film ? 'video' : 'photos'
  /** They pressed "Video", rather than came past it. */
  const [asked, setAsked] = useState(false)
  /** The photo on show last: "Photos" leads back to it. */
  const photo = useRef(0)
  if (active !== film) photo.current = active
  /** The option chosen, by its name ("14K", or a hoop's "15 mm"). */
  const [choice, setChoice] = useState<string | null>(null)
  // The ring size or length it is made to. Needed for the bag; while a piece has no price
  // yet it is up to them, and goes along when they ask for the price.
  const fit = fitFor(product)
  const isRing = fit?.values === RING_SIZES
  // Another metal or carat of the same design keeps the size already chosen. A ring opened
  // afresh starts with the visitor's own size, once they have picked or measured it.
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
    const sameDesign = !!before?.group && before.group === product.group
    const shown = sameDesign ? mediaOf(before) : []
    const was = shown[active] && viewOf(shown[active])
    const same = was ? media.findIndex((m) => viewOf(m) === was) : -1
    const start = sameDesign ? undefined : state.quickStart
    last.current = product
    const at = start === 'video' && film >= 0 ? film : same >= 0 ? same : shown.length === media.length ? active : 0
    setActive(at)
    setAsked((a) => (sameDesign ? a : start === 'video'))
    setTurning((t) => (sameDesign ? t : start === 'turn') && canTurn(product))
    // The purity stays too when the gold's colour, the carat weight or silver is picked.
    const linked = product.variants?.find((v) => v.id === state.quickVariantId)?.label
    setChoice((c) => linked ?? (sameDesign ? c : null))
    if (track.current) track.current.scrollLeft = at * track.current.clientWidth
    setFitValue((v) => (v && fit?.values.includes(v) ? v : null))
  }, [product])

  // Also when they come back from measuring it.
  useLayoutEffect(() => {
    if (isRing && state.ringSize) setFitValue(state.ringSize.us)
  }, [isRing, state.ringSize])

  useEffect(() => () => window.clearTimeout(settle.current), [])

  const name = displayName(product)
  const wished = state.wishlist.includes(product.id)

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
  const needsFit = !!fit && !fitValue
  /** "size" or "length": short, so that it fits in its menu and on the button of the smallest phones. */
  const fitWord = fit?.name.split(' ').pop()?.toLowerCase()

  /** The main button, as long as something has to be chosen first: it leads there. */
  const toChoose = () => {
    if (view !== 'photos') toPhotos() // the choices may have made way for the piece
    window.setTimeout(() => {
      const field = box.current?.querySelector<HTMLElement>(needsChoice ? '.qv-option .chip:not(:disabled)' : '.fit-select')
      field?.focus()
      try {
        if (field instanceof HTMLSelectElement) field.showPicker()
      } catch {
        // an older browser: the list is one tap away
      }
    })
  }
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

  // On phones the button that was pressed for another view is gone: the keyboard goes on from the window.
  useEffect(() => {
    if (document.activeElement === document.body) box.current!.focus({ preventScroll: true })
  }, [view])

  // Photos and video: the thumbnails (laptops) and swiping (phones) both move the same strip.
  const goTo = (i: number) => {
    setTurning(false)
    setActive(i)
    const el = track.current
    // To the video and back in one step, not past all the photos between.
    const atOnce = i === film || active === film || reducedMotion()
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: atOnce ? 'auto' : 'smooth' })
  }
  const toPhotos = () => goTo(photo.current)
  const toVideo = () => {
    setAsked(true)
    goTo(film)
  }
  const onTrackScroll = () => {
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      const el = track.current
      if (el && el.clientWidth) setActive(Math.round(el.scrollLeft / el.clientWidth))
    }, 70)
  }

  /** The other ways to look at it: under the photos on laptops, under or beside them on phones. */
  const ways: { to: 'turn' | 'video'; word: string; says: string; icon: ReactNode; go: () => void }[] = [
    ...(canTurn(product) ? [{ to: 'turn' as const, word: '360°', says: '360°: turn it yourself', icon: <TurnIcon size={19} />, go: () => setTurning(true) }] : []),
    ...(film >= 0 ? [{ to: 'video' as const, word: 'Video', says: 'Video', icon: <PlayIcon size={17} />, go: toVideo }] : []),
  ]
  const loadsEarly = (to: string) => (to === 'turn' ? startsLoading(product) : {})
  const photos = media.filter((m) => m !== 'video')
  const views = photos.length + ways.length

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
        ref={box}
        className={`quickview rise ${views > 1 ? '' : 'one-media'} ${view === 'photos' ? '' : 'moving'}`}
        tabIndex={-1}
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
              <div className="qv-track" ref={track} onScroll={onTrackScroll} aria-hidden={turning}>
                {media.map((m, i) => (
                  // Kept by place, not by photo: the photo on show stays until the next metal's has loaded.
                  <div key={i} className="qv-slide" aria-hidden={i !== active}>
                    {m !== 'video' ? (
                      <img
                        src={sized(m, 900)}
                        srcSet={srcSetFor(m, [600, 900, 1200, 1600])}
                        sizes="(max-width: 900px) 100vw, 50vw"
                        alt={i === 0 ? name : `${name}, view ${i + 1}`}
                        loading={i === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                      />
                    ) : view === 'video' ? (
                      // Only loaded while it is the one on show. The same one for every metal of a piece.
                      <PieceFilm key={product.handle} product={product} asked={asked} />
                    ) : (
                      <FilmStill product={product} />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="qv-media" style={{ background: mediaBackground(product) }} />
            )}
            {media.length > 1 && view === 'photos' && (
              <div className="qv-dots" aria-hidden>
                {media.map((_, i) => (
                  <span key={i} className={i === active ? 'on' : ''} />
                ))}
              </div>
            )}
            {turning && (
              <div className="qv-turning">
                {/* The same one for every metal of a piece, so that it keeps its angle. */}
                <Turntable key={product.handle} product={product} askedFor />
              </div>
            )}
            {ways.length > 0 && (
              <div className={`qv-ways ${view === 'photos' ? '' : 'top'}`}>
                {view !== 'photos' && photos.length > 0 && (
                  <button type="button" onClick={toPhotos}>
                    <ArrowIcon dir="left" size={15} />
                    Photos
                  </button>
                )}
                {ways.map(
                  ({ to, word, says, icon, go }) =>
                    to !== view && (
                      <button key={to} type="button" aria-label={says} onClick={go} {...loadsEarly(to)}>
                        {icon}
                        {word}
                      </button>
                    ),
                )}
              </div>
            )}
          </div>
          {views > 1 && (
            <div className="qv-thumbs" role="tablist" aria-label={`${name}: photos${ways.map((w) => `, ${w.word}`).join('')}`}>
              {photos.map((m, i) => {
                const on = view === 'photos' && active === i
                return (
                  <button key={i} role="tab" aria-selected={on} className={`qv-thumb ${on ? 'on' : ''}`} onClick={() => goTo(i)} aria-label={`Photo ${i + 1}`}>
                    <img src={sized(m, 200)} alt="" loading="lazy" decoding="async" />
                  </button>
                )
              })}
              {ways.map(({ to, word, says, icon, go }) => (
                <button key={to} role="tab" aria-selected={view === to} className={`qv-thumb-way ${view === to ? 'on' : ''}`} aria-label={says} onClick={go} {...loadsEarly(to)}>
                  {icon}
                  {word}
                </button>
              ))}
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
                  <option value="">Choose {fitWord}</option>
                  {fit.values.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
                {isRing && (
                  <a className="text-link qv-size" {...sizer}>
                    Find my size
                  </a>
                )}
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
                ) : needsChoice || needsFit ? (
                  <button className="btn-ink grow" onClick={toChoose}>
                    Choose {needsChoice ? optionName.toLowerCase() : fitWord}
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
