import { useEffect, useRef, useState } from 'react'
import { lightMode, posterWidth, sized, type Product } from '../data/products'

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
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const visible = useRef(false)
  const [near, setNear] = useState(false)
  // The visitor's choice wins: once they pause a film it stays paused.
  const [paused, setPaused] = useState(() => reducedMotion() || lightMode)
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
        loop
        playsInline
        preload="none"
        aria-label={label}
      >
        {near && sources.map((s) => <source key={s.src} src={s.src} type={s.type} />)}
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
}: {
  product: Product
  className?: string
  togglePlacement?: 'top' | 'bottom'
}) {
  if (!product.video) return null
  const poster = product.video.poster ?? product.images[0]
  return (
    <Film
      sources={product.video.sources}
      poster={poster ? sized(poster, posterWidth(900)) : undefined}
      label={`${product.name}, film`}
      name={product.name}
      className={className}
      togglePlacement={togglePlacement}
    />
  )
}
