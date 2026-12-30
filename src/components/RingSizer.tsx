import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { canHover } from '../data/products'
import { RING_SIZES, acrossOf, sizeFor } from '../data/fit'
import { nativeHtml } from '../native'
import { local, useStore } from '../store'
import { ArrowIcon, CloseIcon } from './Icons'
import { useWindow } from './useWindow'

/**
 * "Find your ring size", in one of two ways: lay a ring that fits on a circle on the screen,
 * or measure a strip of paper. A page can't know how big a screen really is, so for the first
 * way a card (they are all of one size) is laid on a frame before. That is remembered for this
 * screen, and the size for every ring in the shop.
 *
 * It opens from "Find your piece", from "Find my size" in a ring's window, and by its own
 * link, /#ring-size.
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

/* ---------------- How large this screen is ---------------- */

/** Every bank card, driving licence and loyalty card has this size, in millimetres, and corners as round as this. */
const CARD = { long: 85.6, short: 53.98, corner: 3.18 }

const SCREEN_KEY = 'mj-screen-v1'
/** Which screen this is: another monitor or another zoom has to be measured again. */
const thisScreen = () =>
  [Math.min(screen.width, screen.height), Math.max(screen.width, screen.height), window.devicePixelRatio, window.visualViewport?.scale ?? 1].join('x')

/** Pixels in a millimetre on this screen, if a card has been laid on it before. */
const savedScale = (): number | null => {
  const [on, scale] = (local.get(SCREEN_KEY) ?? '').split(' ')
  return on === thisScreen() && Number(scale) > 2 ? Number(scale) : null
}

/** Until then: what screens like this one have. For most iPhones, iPads and MacBooks the frame fits at once. */
const likelyScale = (): number => {
  const width = Math.min(screen.width, screen.height)
  const fine = window.devicePixelRatio
  if (canHover) return fine >= 2 ? 5 : 4.4
  if (width >= 600) return width === 744 ? 6.42 : 5.2
  return /iPhone/.test(navigator.userAgent) ? (fine === 2 ? 6.42 : 6.04) : 5.9
}

/** The least and the most pixels a millimetre has on any screen (no phone has as few as some monitors): how far the frame can be changed. */
const [LEAST, LEAST_PHONE, MOST] = [3.2, 4.3, 7.2]

/**
 * How the window is laid out. A phone held upright: the card stands upright too, as large as
 * the screen, with the words inside its frame. A phone on its side: upright beside the words;
 * only the sides of the frame have to match then. Tablets and laptops: the card lies.
 */
const layoutNow = () => {
  const { innerWidth: width, innerHeight: height } = window
  const phone = width < 600 && height > width
  const low = !phone && height <= 500
  // A card is 54 mm wide. The small, old phones are narrower than that.
  const cardFits = phone ? width >= 350 || screen.height / screen.width > 2 : width >= 600
  return { phone, low, upright: phone || low, cardFits }
}

const mm = (n: number) => `${n.toFixed(1)} mm`

type Page = 'ways' | 'card' | 'ring' | 'paper' | 'kept'

function OpenSizer() {
  const { state, dispatch, shopWithFilters } = useStore()
  const box = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const close = () => dispatch({ type: 'setSizer', open: false })
  useWindow(box, close)

  const [{ phone, low, upright, cardFits }, setLayout] = useState(layoutNow)
  const [room, setRoom] = useState({ width: 0, height: 0 })
  const [asked, setPage] = useState<Page>('ways')
  const page = cardFits || asked === 'kept' ? asked : 'paper'
  const [scale, setScale] = useState(savedScale)
  const [guess, setGuess] = useState(() => scale ?? likelyScale())
  const [at, setAt] = useState(() => Math.max(0, RING_SIZES.indexOf(state.ringSize?.us ?? 'US 6½')))
  const [strip, setStrip] = useState('')

  useLayoutEffect(() => {
    const measure = () => {
      setLayout(layoutNow())
      const on = stage.current
      if (on) setRoom({ width: on.clientWidth, height: on.clientHeight })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [page, phone, low])

  // Every page is read out from its first words.
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) title.current?.focus({ preventScroll: true })
    opened.current = true
  }, [page])

  const use = (size: string) => {
    dispatch({ type: 'setRingSize', size })
    // Opened from a ring or from "Find your piece": back there, with the size filled in.
    if (state.quickViewId !== null || state.finder) close()
    else setPage('kept')
  }

  /* The frame, as large as the card on this screen. Where the screen is too low for all of it, all four corners still show. */
  const [across, down] = upright ? [CARD.short, CARD.long] : [CARD.long, CARD.short]
  const most = Math.min(MOST, room.width ? (room.width - 16) / across : MOST)
  const now = Math.min(guess, most)
  const height = room.height ? Math.min(down * now, room.height - 16) : down * now
  const cut = height < down * now - 1
  const hold = phone ? 'Lay it upright on this frame.' : canHover ? `Hold it${low ? ' upright' : ''} against the frame on your screen.` : `Lay it${low ? ' upright' : ''} on the frame.`

  const cardWords = (
    <div className="sizer-words">
      <h2 ref={title} tabIndex={-1}>
        Lay a card on the frame
      </h2>
      <ol>
        <li>Take a bank card, a driving licence or a loyalty card. They are all the same size.</li>
        <li>{hold}</li>
        <li>
          {phone ? 'Press − or +' : 'Move the slider'} until the frame is {cut ? 'as wide as' : 'the size of'} the card.
        </li>
      </ol>
      <p>This tells us how large your screen is. Nothing on your card is read.</p>
    </div>
  )
  const itFits = (
    <button
      className="btn-ink"
      onClick={() => {
        local.set(SCREEN_KEY, `${thisScreen()} ${now.toFixed(4)}`)
        setScale(now)
        setPage('ring')
      }}
    >
      It fits
    </button>
  )

  const size = RING_SIZES[at]
  const round = Number(strip.trim().replace(',', '.'))
  const paperSize = round > 0 ? sizeFor(round / Math.PI) : undefined

  const pages: Record<Page, ReactNode> = {
    ways: (
      <div className="sizer-ways">
        <h2 ref={title} tabIndex={-1}>
          How would you like to measure?
        </h2>
        <p>Choose the one that is easier for you.</p>
        <div>
          <button onClick={() => setPage(scale === null ? 'card' : 'ring')}>
            <RingOnScreen />
            <b>With a ring that fits you</b>
            <span>Lay it on your screen. You also need a bank card or any card of that size.</span>
          </button>
          <button onClick={() => setPage('paper')}>
            <StripOnFinger />
            <b>With a strip of paper</b>
            <span>Wrap it around your finger. You also need a ruler.</span>
          </button>
        </div>
      </div>
    ),
    card: (
      <div className="sizer-measure card">
        <div className="sizer-stage" ref={stage}>
          <div
            className="sizer-card"
            style={{ width: across * now, height, '--corner': `${(CARD.corner * now).toFixed(1)}px` } as CSSProperties}
          >
            {phone ? cardWords : <span>Your card here</span>}
          </div>
        </div>
        {!phone && cardWords}
        <div className="sizer-controls">
          <Slider
            label="Size of the frame"
            min={phone ? LEAST_PHONE : LEAST}
            max={most}
            step={0.01}
            value={now}
            onChange={setGuess}
            text={`${Math.round(across * now)} pixels wide`}
          >
            {phone ? itFits : undefined}
          </Slider>
          {!phone && itFits}
        </div>
      </div>
    ),
    ring: (
      <div className="sizer-measure ring">
        <div className="sizer-stage" ref={stage}>
          <div className="sizer-ring" style={{ '--d': `${(acrossOf(size) * (scale ?? guess)).toFixed(2)}px` } as CSSProperties}>
            {size}
          </div>
        </div>
        <div className="sizer-words">
          <h2 ref={title} tabIndex={-1}>
            Lay your ring on the circle
          </h2>
          <ol>
            <li>Take a ring that fits the finger you want to wear the new one on.</li>
            <li>{canHover ? 'Hold it against the circle on your screen.' : 'Lay it on the circle.'}</li>
            <li>Move the slider until the circle just fills the inside of your ring.</li>
          </ol>
          <p>Between two sizes? Take the larger one.</p>
        </div>
        <div className="sizer-controls">
          <Slider label="Ring size" min={0} max={RING_SIZES.length - 1} step={1} value={at} onChange={setAt} text={size} />
          <button className="btn-ink" onClick={() => use(size)}>
            Use {size}
          </button>
          <p>
            {mm(acrossOf(size))} across, inside.{' '}
            <button className="text-link" onClick={() => setPage('card')}>
              Check the card again
            </button>
          </p>
        </div>
      </div>
    ),
    paper: (
      <div className="sizer-measure paper">
        <div className="sizer-stage">
          <StripOnRuler at={paperSize ? round : 54} />
        </div>
        <div className="sizer-words">
          <h2 ref={title} tabIndex={-1}>
            Measure a strip of paper
          </h2>
          <ol>
            <li>Wrap a thin strip of paper around your finger, snug but not tight.</li>
            <li>Mark the place where it meets.</li>
            <li>Lay it flat, and measure from its end to the mark.</li>
          </ol>
        </div>
        <div className="sizer-controls">
          <label className="sizer-strip">
            From the end to the mark
            <span>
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
              mm
            </span>
          </label>
          <button className="btn-ink" disabled={!paperSize} onClick={() => paperSize && use(paperSize)}>
            {paperSize ? `Use ${paperSize}` : 'Use this size'}
          </button>
          <p aria-live="polite">
            {paperSize
              ? `That is ${paperSize}. Between two sizes we take the larger one.`
              : strip.trim()
                ? `Our rings are made for ${Math.round(acrossOf(RING_SIZES[0]) * Math.PI)} to ${Math.round(acrossOf(RING_SIZES[RING_SIZES.length - 1]) * Math.PI)} mm. Please measure once more, in millimetres.`
                : 'Type what you measured, in millimetres.'}
          </p>
        </div>
      </div>
    ),
    kept: (
      <div className="sizer-kept">
        <h2 ref={title} tabIndex={-1}>
          Your size is {state.ringSize?.us}
        </h2>
        <p>We’ve saved it on this device, and will fill it in for you on every ring.</p>
        <div>
          <a
            className="btn-ink"
            href="/collections/rings"
            onClick={(e) => {
              if (nativeHtml) return
              e.preventDefault()
              shopWithFilters({ types: ['Rings'] })
            }}
          >
            See all rings
          </a>
          <button className="text-link" onClick={() => dispatch({ type: 'openFinder', kind: 'Rings' })}>
            Help me choose a ring
          </button>
        </div>
      </div>
    ),
  }

  return (
    <div className="overlay sizer-overlay" onClick={(e) => e.target === e.currentTarget && close()}>
      <div
        className={`sizer rise on-${page} ${phone ? 'phone' : ''} ${low ? 'low' : ''}`}
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label="Find your ring size"
        tabIndex={-1}
      >
        <div className="sizer-head">
          {page !== 'ways' && page !== 'kept' && cardFits ? (
            <button className="text-link sizer-back" onClick={() => setPage('ways')}>
              <ArrowIcon dir="left" size={15} /> Back
            </button>
          ) : (
            <span className="eyebrow">YOUR RING SIZE</span>
          )}
          {(page === 'card' || page === 'ring') && <span className="sizer-step">Step {page === 'card' ? 1 : 2} of 2</span>}
          <button className="icon-btn" aria-label="Close" onClick={close}>
            <CloseIcon />
          </button>
        </div>
        {pages[page]}
      </div>
    </div>
  )
}

/**
 * A slider with a button at either end for the last little bit; held down, it goes on, slowly
 * at first. With something else in the middle there are only the two buttons.
 */
function Slider({ label, min, max, step, value, onChange, text, children }: {
  label: string
  min: number
  max: number
  step: number
  value: number
  onChange: (value: number) => void
  /** The value in words. */
  text: string
  children?: ReactNode
}) {
  const latest = useRef({ value, min, max })
  latest.current = { value, min, max }
  const timer = useRef(0)
  const frame = useRef(0)
  const stop = () => {
    window.clearTimeout(timer.current)
    cancelAnimationFrame(frame.current)
  }
  useEffect(() => stop, [])

  const by = (d: number) => {
    const l = latest.current
    l.value = Math.min(l.max, Math.max(l.min, l.value + d))
    onChange(l.value)
  }
  const press = (d: number) => {
    stop()
    by(d)
    // Sizes go one by one; the frame grows and shrinks evenly.
    const next = () => {
      by(d)
      timer.current = window.setTimeout(next, 170)
    }
    let since = 0
    let last = 0
    const grow = (now: number) => {
      since ||= last = now
      by(d * Math.min(60, 12 + (now - since) / 25) * ((now - last) / 1000))
      last = now
      frame.current = requestAnimationFrame(grow)
    }
    timer.current = window.setTimeout(() => (step === 1 ? next() : (frame.current = requestAnimationFrame(grow))), 350)
  }
  const button = (d: number, name: string, sign: string) => (
    <button
      type="button"
      className="slide-by"
      aria-label={`${label}: ${name}`}
      disabled={d < 0 ? value <= min : value >= max}
      onPointerDown={(e) => e.button === 0 && press(d)}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      // From the keyboard there is a click without a pointer.
      onClick={(e) => e.detail === 0 && by(d)}
    >
      {sign}
    </button>
  )
  return (
    <div className="slide">
      {button(-step, 'smaller', '−')}
      {children ?? (
        <input
          type="range"
          className="slider"
          style={{ '--at': (value - min) / (max - min) } as CSSProperties}
          aria-label={label}
          aria-valuetext={text}
          min={min}
          max={max}
          step={step}
          value={value}
          onInput={(e) => onChange(Number(e.currentTarget.value))}
        />
      )}
      {button(step, 'larger', '+')}
    </div>
  )
}

/* ---------------- Drawings ---------------- */

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }

const RingOnScreen = () => (
  <svg viewBox="0 0 120 84" {...line}>
    <rect x="21" y="8" width="78" height="54" rx="4" />
    <path d="M10 70h100" />
    <circle cx="60" cy="37" r="15.5" />
    <circle cx="60" cy="37" r="12.5" />
    <path d="M56 17.5h8l3 3.5-7 6.5-7-6.5zM53 21h14" fill="#fff" />
  </svg>
)

/** A finger with a strip of paper around it, and the mark where that meets. */
const StripOnFinger = () => (
  <svg viewBox="0 0 120 84" {...line}>
    <path d="M46 78V28a14 14 0 0 1 28 0v50M53 27a7 7 0 0 1 14 0v5a7 7 0 0 1-14 0z" />
    <path d="M43.5 48h33v12h-33zM76.5 48h26v12h-26" fill="#fff" />
    <path d="M84 45v18" strokeDasharray="3 2.5" />
  </svg>
)

/** The strip laid flat on a ruler, with its mark at so many millimetres. */
const StripOnRuler = ({ at }: { at: number }) => {
  const x = (n: number) => 20 + n * 4
  const end = x(Math.min(68, at))
  return (
    <svg className="sizer-ruler" viewBox="0 0 320 130" {...line}>
      <path d={`M${x(0)} 14H308v26H${x(0)}z`} />
      <path d={`M${x(0)} 14H${end}v26H${x(0)}z`} fill="var(--chosen)" stroke="none" />
      <path d={`M${end} 6v42`} strokeWidth="1.8" />
      <rect x="8" y="52" width="304" height="52" rx="3" />
      <path d={Array.from({ length: 71 }, (_, i) => `M${x(i)} 52v${i % 10 === 0 ? 17 : i % 5 === 0 ? 12 : 7}`).join('')} strokeWidth="0.8" />
      {[0, 10, 20, 30, 40, 50, 60, 70].map((n) => (
        <text key={n} x={x(n)} y="86" textAnchor="middle" fill="currentColor" stroke="none">
          {n}
        </text>
      ))}
      <text x={end} y="122" textAnchor="middle" fill="currentColor" stroke="none" className="sizer-ruler-at">
        {`${at} mm`}
      </text>
    </svg>
  )
}
