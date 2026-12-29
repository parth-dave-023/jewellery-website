import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { displayName, lightMode, posterWidth, sized, type Product } from '../data/products'
import { TurnIcon } from './Icons'
import { PlayPauseIcon, reducedMotion } from './LoopVideo'
import { Turner } from './turner'

/** True for a piece that can be turned by hand: its film shows it in this metal, all the way round. */
export const canTurn = (p: Product | null | undefined): boolean => !!p?.video?.part

/** The scale under the piece: how far it moves for each degree, and after how much of that it repeats. */
const DIAL = { perDegree: 1.6, repeats: 72 }

/**
 * A piece to turn by hand. It opens with a turn, goes on turning calmly, and stops the
 * moment somebody takes hold of it: with a mouse, a finger, a trackpad or the arrow keys.
 * Under it a fine scale moves along, darker as more of the turn has loaded.
 *
 * It is made from the piece's own film (see turner.ts), so it is always the real piece.
 * Nothing loads until it is on the screen. It doesn't turn by itself for visitors whose
 * device asks for less motion, and on a data-saving connection it waits for a press.
 */
export default function Turntable({
  product,
  askedFor = false,
  covered = false,
  children,
}: {
  product: Product
  /** The visitor asked for this very piece, so a slow connection doesn't hold it back. */
  askedFor?: boolean
  /** Something lies over it: it rests until that is gone. */
  covered?: boolean
  /** A button at the right end of the bar under the piece. */
  children?: ReactNode
}) {
  const piece = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const dial = useRef<HTMLDivElement>(null)
  const turner = useRef<Turner | null>(null)
  /** The finger or mouse that holds it, and where that was last. */
  const hand = useRef<{ id: number; x: number; holds: boolean } | null>(null)

  const [wanted, setWanted] = useState(askedFor || !lightMode)
  const [spinning, setSpinning] = useState(() => !reducedMotion())
  const [state, setState] = useState<'loading' | 'shown' | 'waiting' | 'failed'>(wanted ? 'loading' : 'waiting')

  const src = product.video!.sources[0].src
  const [from, to] = product.video!.part!
  const poster = product.images[0]

  useEffect(() => {
    const on = piece.current!
    const scale = dial.current!
    const t = new Turner(
      {
        video: video.current!,
        canvas: canvas.current!,
        onTurn: (angle, resting) => {
          scale.style.setProperty('--at', `${(-(angle * DIAL.perDegree) % DIAL.repeats).toFixed(2)}px`)
          if (!resting) return
          // Counted the way the hand goes: turning it to the right is more.
          const turned = Math.round(360 - angle) % 360
          on.setAttribute('aria-valuenow', String(turned))
          on.setAttribute('aria-valuetext', turned ? `${turned} degrees` : 'Front')
        },
        onLoad: (part) => scale.style.setProperty('--loaded', part.toFixed(2)),
        onShown: () => setState('shown'),
        onSpin: setSpinning,
        onStuck: (failed) => setState(failed ? 'failed' : 'waiting'),
      },
      // Sharp enough while it moves, and light enough for a phone; at rest it is the film's own picture.
      window.innerWidth < 700 ? 480 : 540,
      !reducedMotion(),
    )
    turner.current = t
    return () => t.end()
  }, [])

  useEffect(() => turner.current?.show(src, from, to), [src, from, to])

  // Only while it is on the screen, in the tab being looked at.
  useEffect(() => {
    if (!wanted || covered) return turner.current?.setVisible(false)
    let inView = typeof IntersectionObserver === 'undefined'
    const tell = () => turner.current?.setVisible(inView && !document.hidden)
    const io = inView
      ? null
      : new IntersectionObserver(
          (seen) => {
            const last = seen[seen.length - 1]
            inView = last.isIntersecting && last.intersectionRatio >= 0.2
            tell()
          },
          { threshold: 0.2 },
        )
    io?.observe(piece.current!)
    tell()
    document.addEventListener('visibilitychange', tell)
    return () => {
      io?.disconnect()
      document.removeEventListener('visibilitychange', tell)
    }
  }, [wanted, covered])

  // Two fingers sideways on a trackpad turn it too (and don't go back a page).
  useEffect(() => {
    const el = piece.current!
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
      e.preventDefault()
      turner.current?.nudge((e.deltaX / el.clientWidth) * 180)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || hand.current) return
    try {
      // Still heard when the hand leaves the piece.
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      return // it has let go already
    }
    // A finger may only be scrolling past: it takes hold once it moves sideways.
    const holds = e.pointerType === 'mouse'
    hand.current = { id: e.pointerId, x: e.clientX, holds }
    if (holds) turner.current?.take()
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const h = hand.current
    if (h?.id !== e.pointerId) return
    const moved = e.clientX - h.x
    if (!h.holds) {
      if (Math.abs(moved) < 4) return
      h.holds = true
      turner.current?.take()
    }
    h.x = e.clientX
    // All the way across is all the way round. The front goes the way the hand goes.
    turner.current?.turn((-moved / e.currentTarget.clientWidth) * 360)
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const h = hand.current
    if (h?.id !== e.pointerId) return
    hand.current = null
    const tapped = e.type === 'pointerup'
    if (!wanted) return tapped ? setWanted(true) : undefined
    if (!h.holds && !tapped) return
    if (!h.holds) turner.current?.take()
    turner.current?.release()
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowRight: -6, ArrowUp: -6, ArrowLeft: 6, ArrowDown: 6, PageUp: -45, PageDown: 45, Home: 0 }[e.key]
    if (by === undefined) return
    e.preventDefault()
    if (!wanted) setWanted(true)
    else if (by) turner.current?.nudge(by)
    else turner.current?.front()
  }

  const moving = spinning && state !== 'waiting' && state !== 'failed'
  const hint = { loading: 'Loading…', shown: 'Drag to turn', waiting: 'Tap to load', failed: 'It didn’t load. Tap to try again' }[state]

  return (
    <div className={`turn is-${state}`}>
      <div
        ref={piece}
        className="turn-piece"
        role="slider"
        tabIndex={0}
        aria-label={`Turn the ${displayName(product)}`}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={0}
        aria-valuetext="Front"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
      >
        <video ref={video} muted playsInline preload="none" tabIndex={-1} aria-hidden />
        {/* Over the film, which only feeds the picture above it. */}
        {poster && <img src={sized(poster, posterWidth(900))} alt="" draggable={false} decoding="async" />}
        <canvas ref={canvas} aria-hidden />
      </div>
      <div className="turn-bar">
        <button
          type="button"
          className="icon-btn turn-play"
          aria-label={moving ? 'Stop it turning' : 'Let it turn by itself'}
          onClick={() => (wanted ? turner.current?.toggle() : setWanted(true))}
        >
          <PlayPauseIcon paused={!moving} />
        </button>
        <span className="turn-mid">
          <span className="turn-dial" ref={dial} aria-hidden />
          <span className="turn-hint">{hint}</span>
        </span>
        <span className="turn-side">{children}</span>
      </div>
    </div>
  )
}

/** "Turn it yourself": on a piece's photos, where it can be turned. */
export function TurnButton({ label, onClick, className = '' }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button type="button" className={`turn-btn ${className}`} onClick={onClick}>
      <TurnIcon />
      {label}
    </button>
  )
}
