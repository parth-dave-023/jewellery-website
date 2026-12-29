import { useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { canHover } from '../data/products'
import { RING_SIZES, acrossOf, sizeFor } from '../data/fit'
import { nativeHtml } from '../native'
import { local, useStore } from '../store'
import { CloseIcon } from './Icons'
import { useWindow } from './useWindow'

/**
 * "Find your ring size": lay a ring that fits on a circle on the screen, or measure a strip
 * of paper. A page can't know how big a screen really is, so a bank card laid on it says so
 * first. That is remembered for this screen, and the size for every ring in the shop.
 *
 * It opens from the finder, from "Find my size" in a ring's window, and by its own link,
 * /#ring-size.
 */
export default function RingSizer() {
  const { state } = useStore()
  return state.sizerOpen ? <OpenSizer /> : null
}

/** What makes a link open the ring sizer. */
export function useSizerLink() {
  const { dispatch } = useStore()
  return {
    href: '/#ring-size',
    onClick: (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      dispatch({ type: 'setSizer', open: true })
    },
  }
}

/** Every bank card in the world is this size, in millimetres. */
const CARD = { long: 85.6, short: 53.98 }

const SCREEN_KEY = 'mj-screen-v1'
/** Which screen this is: another monitor or another zoom has to be measured again. */
const thisScreen = () =>
  [Math.min(screen.width, screen.height), Math.max(screen.width, screen.height), window.devicePixelRatio, window.visualViewport?.scale ?? 1].join('x')

/** Pixels in a millimetre on this screen, if a card has been laid on it before. */
const savedScale = (): number | null => {
  const [on, scale] = (local.get(SCREEN_KEY) ?? '').split(' ')
  return on === thisScreen() && Number(scale) > 2 ? Number(scale) : null
}

const mm = (n: number) => `${n.toFixed(1)} mm`

function OpenSizer() {
  const { state, dispatch, shopWithFilters } = useStore()
  const box = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const close = () => dispatch({ type: 'setSizer', open: false })
  useWindow(box, close)

  const [view, setView] = useState({ width: window.innerWidth, height: window.innerHeight, room: 0 })
  // On a phone the card stands upright, its short side across the screen. On the few that
  // have no room for it there is only the strip of paper.
  const sideways = view.height <= 500 && view.width > view.height
  const upright = view.width < 600 || sideways
  const side = upright ? CARD.short : CARD.long
  const cardFits = view.width >= (sideways ? 640 : 350)
  const [hold, on] = canHover ? ['Hold', 'against'] : ['Lay', 'on']

  const [picked, setWay] = useState<'ring' | 'paper'>('ring')
  const way = cardFits ? picked : 'paper'
  const [scale, setScale] = useState(savedScale)
  // Until then: about what most phones, tablets and laptops have.
  const [guess, setGuess] = useState(scale ?? (upright ? 6.15 : canHover ? 4.8 : 5.2))
  const [at, setAt] = useState(() => Math.max(0, RING_SIZES.indexOf(state.ringSize?.us ?? 'US 6½')))
  const [strip, setStrip] = useState('')
  const [kept, setKept] = useState<string | null>(null)

  useLayoutEffect(() => {
    const measure = () => setView({ width: window.innerWidth, height: window.innerHeight, room: stage.current?.clientWidth ?? 0 })
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [way, scale, kept])

  const use = (size: string) => {
    dispatch({ type: 'setRingSize', size })
    // Opened from a ring or from the finder: back there, with the size filled in.
    if (state.quickViewId !== null || state.finder) close()
    else setKept(size)
  }

  const round = Number(strip.trim().replace(',', '.'))
  const paperSize = round > 0 ? sizeFor(round / Math.PI) : undefined

  let body
  if (kept)
    body = (
      <div className="sizer-kept">
        <h2>Your size is {kept}</h2>
        <p>We have kept it on this device, and choose it for you on every ring.</p>
        <div className="sizer-buttons">
          <button className="btn-ink" onClick={() => dispatch({ type: 'openFinder' })}>
            Find your ring
          </button>
          <a
            className="text-link"
            href="/collections/rings"
            onClick={(e) => {
              if (nativeHtml) return
              e.preventDefault()
              shopWithFilters({ types: ['Rings'] })
            }}
          >
            See all rings
          </a>
        </div>
      </div>
    )
  else if (way === 'paper')
    body = (
      <div className="sizer-paper">
        <h2>With a strip of paper</h2>
        <ol>
          <li>Wrap a thin strip of paper around your finger, close but not tight.</li>
          <li>Mark where it meets.</li>
          <li>Lay it flat and measure up to the mark with a ruler.</li>
        </ol>
        <label className="sizer-strip">
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            maxLength={6}
            placeholder="e.g. 54"
            value={strip}
            onInput={(e) => setStrip(e.currentTarget.value)}
            onKeyDown={(e) => e.key === 'Enter' && paperSize && use(paperSize)}
          />
          millimetres
        </label>
        <p className="sizer-result" aria-live="polite">
          {paperSize ? (
            <>
              <b>{paperSize}</b> {mm(acrossOf(paperSize))} across, inside
            </>
          ) : strip.trim() ? (
            `Our rings go from ${mm(acrossOf(RING_SIZES[0]) * Math.PI)} round (${RING_SIZES[0]}) to ${mm(acrossOf(RING_SIZES[RING_SIZES.length - 1]) * Math.PI)} (${RING_SIZES[RING_SIZES.length - 1]}).`
          ) : (
            'Between two sizes we take the larger one.'
          )}
        </p>
        <button className="btn-ink block" disabled={!paperSize} onClick={() => paperSize && use(paperSize)}>
          {paperSize ? `Use ${paperSize}` : 'Use this size'}
        </button>
      </div>
    )
  else if (scale === null) {
    // The card's left edge stays where it is; only the right one moves. A phone or a tablet
    // needs all the width there is.
    const left = canHover ? Math.max(4, (view.room - 4.8 * side) / 2) : 4
    const most = Math.max(side * 4, Math.min(side * 7.5, view.room - left - 4))
    const width = Math.min(guess * side, most)
    body = (
      <>
        <div className="sizer-stage" ref={stage}>
          <div
            className="sizer-card"
            style={{ left, width, height: (width / side) * (upright ? CARD.long : CARD.short), '--corner': `${(width / side) * 3.2}px` } as CSSProperties}
          >
            Your card here
          </div>
        </div>
        <div className="sizer-side">
          <h2>First, a bank card</h2>
          <p>
            {hold} it {upright && 'upright '}
            {on} the screen, its left and lower edges on the lines. Then move the slider until the right line meets its
            right edge. This only measures your screen.
          </p>
          <Slider label="Width of the card" min={side * 3} max={most} step={0.5} value={width} onChange={(w) => setGuess(w / side)} text={`${Math.round(width)} pixels`} />
          <button
            className="btn-ink block"
            onClick={() => {
              const found = width / side
              local.set(SCREEN_KEY, `${thisScreen()} ${found.toFixed(4)}`)
              setScale(found)
            }}
          >
            It fits the card
          </button>
        </div>
      </>
    )
  } else {
    const size = RING_SIZES[at]
    const across = acrossOf(size)
    body = (
      <>
        <div className="sizer-stage" ref={stage}>
          <div className="sizer-ring" style={{ '--d': `${(across * scale).toFixed(2)}px` } as CSSProperties}>
            {size}
          </div>
        </div>
        <div className="sizer-side">
          <h2>Now a ring that fits you</h2>
          <p>
            {hold} it {on} the circle, and move the slider until the circle just fills it. Between two sizes, take the
            larger one.
          </p>
          <Slider label="Ring size" min={0} max={RING_SIZES.length - 1} step={1} value={at} onChange={setAt} text={size} />
          <p className="sizer-mm">
            {mm(across)} across, inside ·{' '}
            <button className="text-link" onClick={() => setScale(null)}>
              Check the screen again
            </button>
          </p>
          <button className="btn-ink block" onClick={() => use(size)}>
            Use {size}
          </button>
        </div>
      </>
    )
  }

  return (
    <div className="overlay sizer-overlay" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="sizer rise" ref={box} role="dialog" aria-modal="true" aria-label="Find your ring size" tabIndex={-1}>
        <div className="sizer-head">
          <span className="eyebrow">YOUR RING SIZE</span>
          <button className="icon-btn" aria-label="Close" onClick={close}>
            <CloseIcon />
          </button>
        </div>
        {!kept && cardFits && (
          <div className="seg" role="tablist" aria-label="How to measure">
            {(['ring', 'paper'] as const).map((w) => (
              <button key={w} role="tab" aria-selected={w === way} className={w === way ? 'on' : ''} onClick={() => setWay(w)}>
                {w === 'ring' ? 'WITH A RING' : 'WITH PAPER'}
              </button>
            ))}
          </div>
        )}
        <div className={`sizer-body ${way === 'ring' && !kept ? 'with-stage' : ''}`}>{body}</div>
      </div>
    </div>
  )
}

/** A slider with a button at either end for the last little bit. */
function Slider({ label, min, max, step, value, onChange, text }: {
  label: string
  min: number
  max: number
  step: number
  value: number
  onChange: (value: number) => void
  /** The value in words. */
  text: string
}) {
  const by = (d: number) => onChange(Math.min(max, Math.max(min, value + d)))
  return (
    <div className="sizer-slide">
      <button className="icon-btn" aria-label={`${label}: smaller`} disabled={value <= min} onClick={() => by(-step)}>
        −
      </button>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={text}
        min={min}
        max={max}
        step={step}
        value={value}
        onInput={(e) => onChange(Number(e.currentTarget.value))}
      />
      <button className="icon-btn" aria-label={`${label}: larger`} disabled={value >= max} onClick={() => by(step)}>
        +
      </button>
    </div>
  )
}
