import { useEffect, useRef, useState } from 'react'
import { described, lightMode, posterWidth, sized, type Product } from '../data/products'

export const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * A film that plays silently on a loop while it is on screen. Nothing is downloaded
 * until it comes near the viewport, and it pauses once it leaves, so a page with
 * several films stays light. Every film has its own pause / play button. Films stay
 * still (showing their still frame until played) for visitors whose device asks for
 * reduced motion, and on data-saver or very slow connections.
 */
export function Film({
  sources,
  poster,
  label,
  name = label,
  className = '',
  togglePlacement = 'bottom',
  part,
  askedFor = false,
}: {
  sources: { src: string; type: string }[]
  /** The still frame, already at the size wanted. */
  poster?: string
  /** What the film shows, for screen readers. */
  label: string
  /** What the pause / play button names ("Pause the film of …"). */
  name?: string
  className?: string
  togglePlacement?: 'top' | 'bottom'
  /** Play only these seconds of the film, over and over (a film that shows several metals in turn). */
  part?: [from: number, to: number]
  /** The visitor opened this very film, so a slow connection doesn't hold it back. */
  askedFor?: boolean
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const visible = useRef(false)
  const [near, setNear] = useState(false)
  // The visitor's choice wins: once they pause a film it stays paused.
  const [paused, setPaused] = useState(() => reducedMotion() || (lightMode && !askedFor))
  const pausedRef = useRef(paused)
  pausedRef.current = paused

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      visible.current = true
      setNear(true)
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        visible.current = entry.isIntersecting
        if (entry.isIntersecting) {
          setNear(true)
          if (el.currentSrc && !pausedRef.current) el.play().catch(() => {})
        } else {
          el.pause()
        }
      },
      { rootMargin: '150px 150px', threshold: 0.2 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Sources are added once the film is near; load them, and start if it is on screen.
  useEffect(() => {
    const el = ref.current
    if (!near || !el) return
    el.load()
    if (visible.current && !pausedRef.current) el.play().catch(() => {})
  }, [near])

  // Keep to its part of the film. Watched frame by frame while it plays: the browser's own
  // time updates come up to a quarter of a second apart, long enough to see the next metal.
  const [from, to] = part ?? []
  useEffect(() => {
    const el = ref.current
    if (!el || from === undefined || to === undefined) return
    let frame = 0
    const inside = () => {
      if (el.currentTime >= to - 0.07 || el.currentTime < from - 0.3) el.currentTime = from
    }
    const keep = () => {
      inside()
      frame = el.paused ? 0 : requestAnimationFrame(keep)
    }
    const start = () => {
      if (!frame) frame = requestAnimationFrame(keep)
    }
    const ready = () => {
      if (el.currentTime < from || el.currentTime >= to) el.currentTime = from
    }
    // The last metal's part ends with the film. It doesn't loop by itself (that would show the
    // first metal for a moment): it stops on its last picture and goes back to its own start.
    const again = () => {
      el.currentTime = from
      el.play().catch(() => {})
    }
    el.addEventListener('loadedmetadata', ready)
    el.addEventListener('play', start)
    el.addEventListener('timeupdate', inside)
    el.addEventListener('ended', again)
    if (el.readyState) ready()
    if (!el.paused) start()
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('loadedmetadata', ready)
      el.removeEventListener('play', start)
      el.removeEventListener('timeupdate', inside)
      el.removeEventListener('ended', again)
    }
  }, [from, to])

  const toggle = () => {
    const el = ref.current
    if (!el) return
    if (paused) {
      setPaused(false)
      setNear(true)
      el.play().catch(() => {})
    } else {
      setPaused(true)
      el.pause()
    }
  }

  return (
    <>
      <video
        ref={ref}
        className={className}
        poster={poster}
        muted
        loop={!part}
        playsInline
        preload="none"
        aria-label={label}
      >
        {/* "#t=" lets the browser fetch the film from that second on, not from its start. */}
        {near && sources.map((s) => <source key={s.src} src={from ? `${s.src}#t=${from}` : s.src} type={s.type} />)}
      </video>
      <button
        type="button"
        className={`film-toggle ${togglePlacement === 'top' ? 'top' : ''}`}
        onClick={(e) => {
          e.stopPropagation()
          toggle()
        }}
        aria-label={paused ? `Play the film of ${name}` : `Pause the film of ${name}`}
      >
        <PlayPauseIcon paused={paused} />
      </button>
    </>
  )
}

export function PlayPauseIcon({ paused }: { paused: boolean }) {
  return paused ? (
    <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true">
      <path d="M1 1l10 6-10 6z" fill="currentColor" />
    </svg>
  ) : (
    <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true">
      <path d="M2 1h3v12H2zM7 1h3v12H7z" fill="currentColor" />
    </svg>
  )
}

/** A product's own film (the real piece), as on its card and in the films row. */
export default function LoopVideo({
  product,
  className = '',
  togglePlacement = 'bottom',
  askedFor,
}: {
  product: Product
  className?: string
  togglePlacement?: 'top' | 'bottom'
  askedFor?: boolean
}) {
  if (!product.video) return null
  const poster = product.video.poster ?? product.images[0]
  return (
    <Film
      sources={product.video.sources}
      poster={poster ? sized(poster, posterWidth(900)) : undefined}
      label={`${described(product)}, film`}
      name={described(product)}
      className={className}
      togglePlacement={togglePlacement}
      part={product.video.part}
      askedFor={askedFor}
    />
  )
}
