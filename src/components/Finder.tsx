import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import {
  METAL_DOTS,
  PHOTO_WIDTHS,
  canHover,
  displayName,
  lightMode,
  shopLink,
  sized,
  srcSetFor,
  styleLabel,
  type Product,
  type Shape,
} from '../data/products'
import {
  PURITY_NOTE,
  RING_SHAPES,
  SETTING_NOTES,
  metalsFor,
  possible,
  ringFilters,
  ringFor,
  ringsFor,
  settingsFor,
  type RingPicks,
} from '../data/finder'
import { RING_SIZES } from '../data/fit'
import { nativeHtml } from '../native'
import { pageCovered, useStore } from '../store'
import DiamondIcon from './DiamondIcon'
import { CloseIcon } from './Icons'
import { reducedMotion } from './LoopVideo'
import ProductCard from './ProductCard'
import { useSizerLink } from './RingSizer'
import { useWindow } from './useWindow'

/**
 * "Find your ring": a stone, a setting, a metal and a size, each one a picture to tap, with
 * the ring so far beside them. It ends with the rings in the shop that match. Every step can
 * be skipped, and gone back to by its name at the top.
 *
 * It opens in a window from the home page (FinderBand), the menu and the picture at the top,
 * and by its own link, /#find-your-ring.
 */
export default function Finder() {
  const { state } = useStore()
  return state.finder ? <OpenFinder shape={state.finder.shape} /> : null
}

/** What makes a link open the finder. (In a new tab, or before the page is ready, its address does.) */
export function useFinderLink() {
  const { dispatch } = useStore()
  return {
    href: '/#find-your-ring',
    onClick: (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      dispatch({ type: 'openFinder' })
    },
  }
}

const rings = (n: number) => `${n} ${n === 1 ? 'ring' : 'rings'}`

const PICTURE = { widths: [400, 600, 800, 1000, 1200], sizes: '(max-width: 900px) 300px, 520px' }

/** The ring for the choices so far. Another one fades in over it, once its photo is there; until then the old one is faint. */
function RingPicture({ product, lazy }: { product: Product; lazy?: boolean }) {
  const src = product.images[0]
  const [loaded, setLoaded] = useState<{ last: string; before?: string }>({ last: src })
  const under = loaded.last === src ? loaded.before : loaded.last
  const top = useRef<HTMLImageElement>(null)
  const isThere = () => setLoaded((l) => (l.last === src ? l : { last: src, before: l.last }))
  // Back to the ring before: its photo is still on the page, and doesn't say a second time that it has loaded.
  useLayoutEffect(() => {
    if (top.current?.complete && top.current.naturalWidth) isThere()
  }, [src])
  const photo = (url: string) => ({ src: sized(url, 800), srcSet: srcSetFor(url, PICTURE.widths), sizes: PICTURE.sizes, decoding: 'async' as const, loading: lazy ? ('lazy' as const) : undefined })
  return (
    <div className="ring-picture">
      {under && under !== src && <img key={under} {...photo(under)} className="leaving" alt="" />}
      <img
        key={src}
        ref={top}
        {...photo(src)}
        className={loaded.last === src ? '' : 'waiting'}
        alt={displayName(product)}
        onLoad={isThere}
      />
    </div>
  )
}

/** The stones to choose from, as drawings seen from above. */
function Stones({ chosen, lit, onPick, onPoint }: {
  /** The one chosen, or null when none is yet; left out where a press opens the finder instead. */
  chosen?: Shape | null
  /** The one in the picture beside them. */
  lit?: Shape
  onPick: (shape: Shape) => void
  /** The mouse is over a stone, or has left them (undefined). */
  onPoint: (shape?: Shape) => void
}) {
  return (
    <div className="pick-stones" role="group" aria-label="Stone" style={{ '--half': Math.ceil(RING_SHAPES.length / 2) } as CSSProperties} onMouseLeave={() => onPoint()}>
      {RING_SHAPES.map((shape) => (
        <button
          key={shape}
          className={`pick-stone ${shape === chosen ? 'on' : ''} ${shape === lit ? 'lit' : ''}`}
          aria-pressed={chosen === undefined ? undefined : shape === chosen}
          onClick={() => onPick(shape)}
          onMouseEnter={() => canHover && onPoint(shape)}
        >
          <DiamondIcon shape={shape} size={64} />
          {shape}
        </button>
      ))}
    </div>
  )
}

const STEPS = ['Stone', 'Setting', 'Metal', 'Size']
/** After the last step: the rings. */
const FOUND = STEPS.length
/** The rings shown in the window; all of them are in the shop. */
const MOST = 24

function OpenFinder({ shape }: { shape?: Shape }) {
  const { state, dispatch, shopWithFilters } = useStore()
  const sizer = useSizerLink()
  const box = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(shape ? 1 : 0)
  const [picks, setPicks] = useState<RingPicks>({ shape })
  /** What the mouse is over: shown in the picture, not chosen. */
  const [pointed, setPointed] = useState<RingPicks>({})
  // A ring's own window, a message or the sizer lies over it, and it is still there afterwards.
  const behind = state.quickViewId !== null || state.contact !== null || state.sizerOpen
  const close = () => dispatch({ type: 'closeFinder' })
  useWindow(box, close, behind)

  const go = (to: number) => {
    setStep(to)
    setPointed({})
  }
  // The next question is read out, and the rings start from the top.
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) title.current?.focus({ preventScroll: true })
    opened.current = true
    list.current?.scrollTo(0, 0)
  }, [step])

  /** Pressed once it is chosen, pressed again it isn't. */
  const pick = <K extends keyof RingPicks>(kind: K, value: RingPicks[K]) => {
    setPicks((p) => possible({ ...p, [kind]: p[kind] === value ? undefined : value }))
    setPointed({})
  }

  const size = state.ringSize?.us
  const chosen = [picks.shape, picks.style && styleLabel(picks.style), picks.metal, size]
  const shown = ringFor(possible({ ...picks, ...pointed })) ?? ringFor({})
  const cards = ringsFor(picks)
  const metal = pointed.metal ?? picks.metal
  const setting = pointed.style ?? picks.style

  // The mouse can run over all the choices, so their photos are fetched ahead of it.
  const ahead = !canHover || lightMode ? [] : step === 0 ? RING_SHAPES.map((s) => ({ shape: s })) : step === 2 ? metalsFor(picks).map((m) => ({ ...picks, metal: m })) : []
  useEffect(() => {
    for (const p of ahead) {
      const src = ringFor(p)?.images[0]
      if (!src) continue
      const img = new Image()
      img.fetchPriority = 'low'
      img.sizes = PICTURE.sizes
      img.srcset = srcSetFor(src, PICTURE.widths) ?? ''
    }
  }, [step])

  if (!shown) return null

  const steps = (
    <ol className="finder-steps">
      {STEPS.map((name, i) => (
        <li key={name}>
          <button className={i === step ? 'on' : ''} aria-current={i === step ? 'step' : undefined} onClick={() => go(i)}>
            <span>{name}</span>
            <b>{chosen[i] ?? 'Any'}</b>
          </button>
        </li>
      ))}
    </ol>
  )

  const question = [
    {
      ask: 'Which stone do you like?',
      note: 'Every picture here is one of our own rings.',
      answers: (
        <Stones chosen={picks.shape ?? null} onPick={(s) => pick('shape', s)} onPoint={(s) => setPointed(s ? { shape: s } : {})} />
      ),
    },
    {
      ask: 'How should it be set?',
      note: (setting && SETTING_NOTES[setting]) ?? 'Alone, or with smaller stones around it.',
      answers: (
        <div className="pick-settings" role="group" aria-label="Setting" onMouseLeave={() => setPointed({})}>
          {settingsFor(picks).map((style) => {
            const src = ringFor(possible({ ...picks, style }))?.images[0]
            return (
              <button
                key={style}
                className={`pick-setting ${style === picks.style ? 'on' : ''}`}
                aria-pressed={style === picks.style}
                onClick={() => pick('style', style)}
                onMouseEnter={() => canHover && setPointed({ style })}
              >
                {src && <img src={sized(src, 300)} srcSet={srcSetFor(src, PHOTO_WIDTHS.slice(0, 3))} sizes="120px" alt="" decoding="async" />}
                <span>{styleLabel(style)}</span>
              </button>
            )
          })}
        </div>
      ),
    },
    {
      ask: 'In which metal?',
      note: metal === 'Silver' ? 'Sterling silver. The photos show it in white gold.' : PURITY_NOTE,
      answers: (
        <div className="pick-metals" role="group" aria-label="Metal" onMouseLeave={() => setPointed({})}>
          {metalsFor(picks).map((m) => (
            <button
              key={m}
              className={`pick-metal ${m === picks.metal ? 'on' : ''}`}
              aria-pressed={m === picks.metal}
              onClick={() => pick('metal', m)}
              onMouseEnter={() => canHover && setPointed({ metal: m })}
            >
              <span className="metal-dot" style={{ background: METAL_DOTS[m] }} />
              <span>{m}</span>
            </button>
          ))}
        </div>
      ),
    },
    {
      ask: 'What is your ring size?',
      note: 'If you aren’t sure, measure it here, or leave it for later.',
      answers: (
        <div className="pick-sizes">
          <select
            className={`fit-select ${size ? '' : 'empty'}`}
            aria-label="Ring size"
            value={size ?? ''}
            onChange={(e) => dispatch({ type: 'setRingSize', size: e.currentTarget.value || null })}
          >
            <option value="">I know my size</option>
            {RING_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <a className="btn-outline" {...sizer}>
            Measure it on this screen
          </a>
        </div>
      ),
    },
  ][step]

  const inShop = ringFilters(picks)
  // Few match both the stone and the setting: other rings with that stone may please them too.
  const near =
    question || cards.length > 3 || !picks.shape || !picks.style
      ? []
      : ringsFor({ shape: picks.shape, metal: picks.metal }).filter((c) => !cards.some((x) => x.key === c.key)).slice(0, 4)

  return (
    <div className={`overlay finder-overlay ${behind ? 'behind' : ''}`} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className={`finder rise ${question ? '' : 'found'}`} ref={box} role="dialog" aria-modal="true" aria-label="Find your ring" tabIndex={-1}>
        <div className="finder-head">
          <span className="eyebrow">FIND YOUR RING</span>
          <button className="icon-btn finder-close" aria-label="Close" onClick={close}>
            <CloseIcon />
          </button>
          {steps}
        </div>

        {question ? (
          <>
            <div className="finder-picture">
              <RingPicture product={shown} />
              <p>{displayName(shown)}</p>
            </div>
            <div className="finder-step">
              <h2 ref={title} tabIndex={-1}>
                {question.ask}
              </h2>
              <p className="finder-note">{question.note}</p>
              {question.answers}
            </div>
          </>
        ) : (
          <div className="finder-list" ref={list}>
            <h2 ref={title} tabIndex={-1}>
              {cards.length === 1 ? '1 ring matches' : `${cards.length} rings${chosen.slice(0, 3).some(Boolean) ? ' match' : ''}`}
            </h2>
            <p className="finder-note">{size ? `Each one opens in ${size}.` : 'Open one to choose its size.'}</p>
            <RingGrid cards={cards.slice(0, MOST)} />
            {near.length > 0 && (
              <>
                <h3>More with this stone</h3>
                <RingGrid cards={near} />
              </>
            )}
          </div>
        )}

        <div className="finder-foot">
          {question ? (
            <>
              {step > 0 ? (
                <button className="text-link" onClick={() => go(step - 1)}>
                  Back
                </button>
              ) : (
                <span />
              )}
              {step < FOUND - 1 && (
                <span className="finder-count" aria-live="polite">
                  {rings(cards.length)}
                </span>
              )}
              <button className={chosen[step] || step === FOUND - 1 ? 'btn-ink' : 'btn-outline'} onClick={() => go(step + 1)}>
                {step === FOUND - 1 ? `See ${rings(cards.length)}` : chosen[step] ? 'Next' : 'Skip'}
              </button>
            </>
          ) : (
            <>
              <button
                className="text-link"
                onClick={() => {
                  setPicks({})
                  go(0)
                }}
              >
                Start again
              </button>
              <a
                className="btn-outline"
                href={shopLink(inShop)}
                onClick={(e) => {
                  if (nativeHtml) return
                  e.preventDefault()
                  shopWithFilters(inShop)
                }}
              >
                {cards.length > MOST ? `See all ${cards.length} in the shop` : 'See them in the shop'}
              </a>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

const RingGrid = ({ cards }: { cards: ReturnType<typeof ringsFor> }) => (
  <div className="product-grid">
    {cards.map((c) => (
      <ProductCard key={c.key} product={c.product} options={c.options} sizes="(max-width: 345px) 92vw, (max-width: 700px) 47vw, 260px" />
    ))}
  </div>
)

/** How long each stone is shown on the home page before the next one, in milliseconds. After one round it rests. */
const EACH = 2600

/**
 * The finder's first question, on the home page: the stones, and a ring with the one that is
 * lit up. They take turns, once, or until somebody points at one; picking one opens the finder with it.
 */
export function FinderBand() {
  const { state, dispatch } = useStore()
  const sizer = useSizerLink()
  const band = useRef<HTMLElement>(null)
  const [at, setAt] = useState(0)
  const [pointed, setPointed] = useState<Shape>()
  const [inView, setInView] = useState(false)
  const covered = pageCovered(state)

  useEffect(() => {
    if (!band.current || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((seen) => setInView(seen[seen.length - 1].isIntersecting), { threshold: 0.3 })
    io.observe(band.current)
    return () => io.disconnect()
  }, [])

  const round = RING_SHAPES.length
  const runs = inView && at < round && !covered && !pointed && !lightMode && !reducedMotion()
  useEffect(() => {
    if (!runs) return
    const next = window.setInterval(() => setAt((i) => i + 1), EACH)
    return () => window.clearInterval(next)
  }, [runs])

  const lit = pointed ?? RING_SHAPES[at % round]
  const shown = lit && ringFor({ shape: lit })
  if (round < 3 || !shown) return null
  const open = (shape?: Shape) => dispatch({ type: 'openFinder', shape })

  return (
    <section id="find-your-ring" ref={band} className="findband" aria-labelledby="findband-title">
      <div className="container findband-inner">
        <button className="findband-picture" onClick={() => open(lit)} aria-label={`Find a ring with this stone: ${lit}`}>
          <RingPicture product={shown} lazy />
        </button>
        <div className="findband-copy">
          <span className="eyebrow">FOUR QUICK CHOICES</span>
          <h2 id="findband-title">Find your ring</h2>
          <p>Start with the stone. Then pick a setting, a metal and your size, and see the rings that match.</p>
        </div>
        <div className="findband-stones">
          <Stones lit={lit} onPick={open} onPoint={setPointed} />
          <a className="text-link" {...sizer}>
            Don’t know your size? Measure it on your screen&nbsp;→
          </a>
        </div>
      </div>
    </section>
  )
}
