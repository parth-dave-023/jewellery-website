import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { SINGULAR, displayName, lightMode, posterWidth, sized, type Product } from '../data/products'
import { HandIcon } from './Icons'
import { PlayPauseIcon, reducedMotion } from './LoopVideo'
import { Turner, warmUp } from './turner'

/** True for a piece that can be turned by hand: its pictures from every side are in the shop. */
export const canTurn = (p: Product | null | undefined): boolean => !!p?.turn

/** From one edge of the piece to the other is so many degrees. */
const ACROSS = 300

/** What the words under it call a piece: "ring", "earrings". */
const kindOf = (p: Product): string => (p.type ? SINGULAR[p.type].toLowerCase() : 'piece')

/** How far it is turned, in words, for those who can't see it. */
const inWords = (degrees: number): string => {
  const n = Math.round(Math.abs(degrees))
  return n < 2 ? 'Front' : n > 178 ? 'Back' : `${n} degrees to the ${degrees > 0 ? 'right' : 'left'}`
}

/**
 * A piece to turn by hand: drag it, or the slider under it, or use the arrow keys, or two
 * fingers on a trackpad. When it is first seen it goes round once, and then swings a little,
 * with a hand on it, to show how. The button beside the slider lets it turn by itself.
 *
 * Its pictures come from the piece's own film (see turner.ts), so it is always the real piece.
 * They load when it is nearly on the screen. Visitors whose device asks for less motion only
 * see it move when they move it, and on a data-saving connection it waits for a press.
 */
export default function Turntable({
  product,
  askedFor = false,
  covered = false,
}: {
  product: Product
  /** The visitor asked for this very piece, so a slow connection doesn't hold it back. */
  askedFor?: boolean
  /** Something lies over it: it rests until that is gone. */
  covered?: boolean
}) {
  const piece = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const slider = useRef<HTMLInputElement>(null)
  const turner = useRef<Turner | null>(null)
  /** The finger or mouse on the piece: where it was last, whether it has taken hold, and whether the browser tells which button is down. */
  const hand = useRef<{ id: number; x: number; holds: boolean; tells: boolean } | null>(null)
  const sliding = useRef(false)

  const [wanted, setWanted] = useState(askedFor || !lightMode)
  const [spinning, setSpinning] = useState(false)
  const [state, setState] = useState<'loading' | 'changing' | 'shown' | 'ready' | 'failed'>('loading')

  const file = product.turn!
  const poster = product.images[0]
  const kind = kindOf(product)
  /** The metal it shows, when that isn't the piece's own. */
  const shows = file.shows ?? product.shownIn

  useEffect(() => {
    const on = piece.current!
    const line = slider.current!
    let saying = 0
    const touch = window.matchMedia?.('(pointer: coarse)').matches
    const t = new Turner(
      {
        canvas: canvas.current!,
        onTurn: (degrees) => {
          if (!sliding.current) line.value = degrees.toFixed(1)
          window.clearTimeout(saying)
          saying = window.setTimeout(() => line.setAttribute('aria-valuetext', inWords(degrees)), 200)
        },
        onEnds: (left, right) => {
          line.min = left.toFixed(1)
          line.max = right.toFixed(1)
        },
        onLoad: (part) => line.style.setProperty('--loaded', part.toFixed(2)),
        onState: setState,
        onSpin: setSpinning,
        onSwing: (at) => {
          on.classList.toggle('shows', at !== undefined)
          on.style.setProperty('--swing', (at ?? 0).toFixed(3))
        },
      },
      reducedMotion(),
      touch ? { lanes: 3, kept: 48 } : { lanes: 6, kept: 80 },
    )
    turner.current = t

    const fit = () => t.fit(Math.min(on.clientWidth, on.clientHeight) * window.devicePixelRatio)
    fit()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    ro?.observe(on)

    // Let go, wherever that happens: off the piece, outside the window, or when the browser takes the finger to scroll.
    const letGo = (e?: Event) => {
      if (e?.type === 'blur' && e.target !== window) return // only something on the page that lost the focus
      const h = hand.current
      if (h && !(e instanceof window.PointerEvent && e.pointerId !== h.id)) {
        hand.current = null
        if (h.holds) t.release()
      }
      if (sliding.current) {
        sliding.current = false
        t.release()
      }
    }
    const ends = ['pointerup', 'pointercancel', 'blur'] as const
    ends.forEach((name) => window.addEventListener(name, letGo, true))
    line.addEventListener('change', letGo)
    line.addEventListener('touchend', letGo)

    // Two fingers sideways on a trackpad turn it too (and don't go back a page).
    let rolling = 0
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
      e.preventDefault()
      t.turn((-e.deltaX / on.clientWidth) * ACROSS * 0.6)
      window.clearTimeout(rolling)
      rolling = window.setTimeout(() => t.release(), 110)
    }
    on.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      t.end()
      ro?.disconnect()
      window.clearTimeout(saying)
      window.clearTimeout(rolling)
      ends.forEach((name) => window.removeEventListener(name, letGo, true))
      line.removeEventListener('change', letGo)
      line.removeEventListener('touchend', letGo)
      on.removeEventListener('wheel', onWheel)
    }
  }, [])

  useEffect(() => turner.current?.show(file), [file.src, file.from])

  // It loads when it is nearly on the screen, and moves only while it is on it, in the tab being looked at.
  useEffect(() => {
    if (!wanted || covered) return turner.current?.setVisible(false)
    let inView = false
    const tell = () => turner.current?.setVisible(inView && !document.hidden)
    if (typeof IntersectionObserver === 'undefined') {
      inView = true
      return tell()
    }
    const latest = (seen: IntersectionObserverEntry[]) => seen[seen.length - 1]
    const near = new IntersectionObserver((seen) => latest(seen).isIntersecting && turner.current?.load(), { rootMargin: '500px 0px' })
    const on = new IntersectionObserver(
      (seen) => {
        inView = latest(seen).isIntersecting && latest(seen).intersectionRatio >= 0.35
        tell()
      },
      { threshold: [0, 0.35, 0.5] },
    )
    near.observe(piece.current!)
    on.observe(piece.current!)
    document.addEventListener('visibilitychange', tell)
    return () => {
      near.disconnect()
      on.disconnect()
      document.removeEventListener('visibilitychange', tell)
    }
  }, [wanted, covered])

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!wanted || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
    try {
      // Still heard when the hand leaves the piece.
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      return // it has let go already
    }
    // A finger may only be scrolling past: it takes hold once it moves sideways.
    const holds = e.pointerType === 'mouse'
    hand.current = { id: e.pointerId, x: e.clientX, holds, tells: e.buttons > 0 }
    if (!holds) return
    turner.current?.take()
    slider.current?.focus({ preventScroll: true }) // so that the arrow keys go on from here
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const h = hand.current
    if (h?.id !== e.pointerId) return
    // The mouse button was let go where the page couldn't hear it. (Tools that move the mouse for someone may never say that it is down.)
    if (e.pointerType === 'mouse' && h.tells && !(e.buttons & 1)) {
      hand.current = null
      return turner.current?.release()
    }
    const moved = e.clientX - h.x
    if (!h.holds) {
      if (Math.abs(moved) < 5) return
      h.x = e.clientX
      h.holds = true
      return turner.current?.take()
    }
    h.x = e.clientX
    const { clientWidth, clientHeight } = e.currentTarget
    turner.current?.turn((moved / Math.min(clientWidth, clientHeight)) * ACROSS)
  }
  /** A press on the piece would take the focus from its slider again. */
  const keepFocus = (e: MouseEvent<HTMLDivElement>) => e.preventDefault()
  /** A tap with a finger stops it, if it is turning by itself. */
  const onTap = () => {
    if (spinning) turner.current?.toggle()
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const by = { ArrowRight: 7.2, ArrowUp: 7.2, ArrowLeft: -7.2, ArrowDown: -7.2, PageUp: 45, PageDown: -45, Home: 0 }[e.key]
    if (by === undefined) return
    e.preventDefault()
    if (by) turner.current?.nudge(by)
    else turner.current?.front()
  }

  const start = () => {
    if (state === 'failed') setState('loading')
    if (!wanted) setWanted(true)
    else turner.current?.load()
  }
  const waits = !wanted || state === 'failed'
  const hint = !wanted
    ? 'It hasn’t loaded, to save your data'
    : state === 'failed'
      ? 'It didn’t load'
      : state !== 'ready'
        ? 'Loading…'
        : shows
          ? `Shown in ${shows.toLowerCase()}. Drag to turn`
          : `Drag the ${kind} to turn ${kind === 'earrings' ? 'them' : 'it'}`

  return (
    <div className={`turn is-${state}`}>
      <div ref={piece} className="turn-piece" onPointerDown={onDown} onPointerMove={onMove} onMouseDown={keepFocus} onClick={onTap}>
        {poster && <img src={sized(poster, posterWidth(900))} alt="" draggable={false} decoding="async" />}
        <canvas ref={canvas} role="img" aria-label={displayName(product)} />
        <span className="turn-hand" aria-hidden>
          <HandIcon />
        </span>
        {waits && (
          <button type="button" className="btn-outline turn-start" onClick={start}>
            {wanted ? 'Try again' : `Turn the ${kind}`}
          </button>
        )}
      </div>
      <div className="turn-bar">
        <button
          type="button"
          className="icon-btn turn-play"
          aria-label={spinning ? 'Stop it turning' : 'Let it turn by itself'}
          disabled={waits}
          onClick={() => turner.current?.toggle()}
        >
          <PlayPauseIcon paused={!spinning} />
        </button>
        <span className="turn-mid">
          <input
            ref={slider}
            type="range"
            className="slider turn-slider"
            style={{ '--loaded': 0 } as CSSProperties}
            min={-180}
            max={180}
            step="any"
            defaultValue="0"
            disabled={waits}
            aria-label={`Turn the ${displayName(product)}`}
            aria-valuetext="Front"
            onInput={(e) => {
              sliding.current = true
              turner.current?.turnTo(Number(e.currentTarget.value))
            }}
            onKeyDown={onKey}
          />
          <span className="turn-hint">{hint}</span>
        </span>
      </div>
    </div>
  )
}

/** For a button that opens a piece to turn: its pictures start loading as the pointer reaches it. */
export const startsLoading = ({ turn }: Product) => {
  const start = () => turn && !lightMode && warmUp(turn)
  return { onPointerEnter: start, onFocus: start }
}
