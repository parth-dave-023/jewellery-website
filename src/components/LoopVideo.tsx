import { useEffect, useRef, useState } from 'react'
import { sized, type Product } from '../data/products'

/**
 * A product film that plays silently on a loop while it is on screen. Nothing is
 * downloaded until it comes near the viewport, and it pauses once it leaves, so a
 * page with several films stays light.
 */
export default function LoopVideo({ product, className = '' }: { product: Product; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const visible = useRef(false)
  const [near, setNear] = useState(false)
  const poster = product.video?.poster ?? product.images[0]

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
          if (el.currentSrc) el.play().catch(() => {})
        } else {
          el.pause()
        }
      },
      { rootMargin: '150px 0px', threshold: 0.2 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Sources are added once the film is near; load them, and start if it is on screen.
  useEffect(() => {
    const el = ref.current
    if (!near || !el) return
    el.load()
    if (visible.current) el.play().catch(() => {})
  }, [near])

  if (!product.video) return null
  return (
    <video
      ref={ref}
      className={className}
      poster={poster ? sized(poster, 900) : undefined}
      muted
      loop
      playsInline
      preload="none"
      aria-label={`${product.name}, film`}
    >
      {near && product.video.sources.map((s) => <source key={s.src} src={s.src} type={s.type} />)}
    </video>
  )
}
