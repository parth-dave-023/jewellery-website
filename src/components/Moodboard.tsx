import { useEffect, useRef, useState } from 'react'
import { CAT_FILM_WIDE, MOODBOARD, type BrandFilm, type BrandMedia } from '../data/brandMedia'
import { sized, srcSetFor } from '../data/products'
import { Film } from './LoopVideo'
import { TALL_FILM_SCREEN } from './Hero'

const useMatches = (query: string): boolean => {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return
    const update = () => setOn(mq.matches)
    update()
    mq.addEventListener?.('change', update)
    return () => mq.removeEventListener?.('change', update)
  }, [query])
  return on
}

const filmSources = (f: BrandFilm) => [{ src: f.src, type: 'video/mp4' }]

function Item({ media }: { media: BrandMedia }) {
  return (
    <figure className={`mood-item ${media.kind}`} style={{ aspectRatio: `${media.width} / ${media.height}` }}>
      {media.kind === 'film' ? (
        <Film sources={filmSources(media)} poster={sized(media.poster, 600)} label={media.label} />
      ) : (
        <img
          src={sized(media.src, 600)}
          srcSet={srcSetFor(media.src, [400, 600, 900, 1200])}
          sizes="(max-width: 560px) 70vw, 34vw"
          alt={media.label}
          loading="lazy"
          decoding="async"
        />
      )}
    </figure>
  )
}

/**
 * The client's mood pictures (src/data/brandMedia.ts): a row to swipe or scroll
 * through, films and photos taking turns. They are only for the look of the site,
 * so nothing here links to a piece or says anything about one. Upright screens play
 * the upright films behind the hero, so the wide film gets its own band here instead.
 */
export default function Moodboard() {
  const tall = useMatches(TALL_FILM_SCREEN)
  const row = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState<{ start: boolean; end: boolean }>({ start: true, end: false })

  const onScroll = () => {
    const el = row.current
    if (!el) return
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 })
  }
  useEffect(onScroll, [])

  const page = (dir: 1 | -1) => {
    const el = row.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' })
  }

  return (
    <section id="moodboard" className="mood" aria-labelledby="mood-title">
      <div className="container">
        <div className="sec-head row">
          <div>
            <span className="eyebrow">MOODBOARD</span>
            <h2 id="mood-title">Light, colour and a little cat</h2>
          </div>
          <div className="mood-arrows">
            <button type="button" className="icon-btn" aria-label="Scroll the moodboard back" disabled={edge.start} onClick={() => page(-1)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <button type="button" className="icon-btn" aria-label="Scroll the moodboard on" disabled={edge.end} onClick={() => page(1)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </div>
      <div className="mood-row" ref={row} onScroll={onScroll} tabIndex={0} aria-label="Moodboard: films and photos">
        {MOODBOARD.map((m) => (
          <Item key={m.id} media={m} />
        ))}
      </div>
      {tall && (
        <div className="container">
          <div className="mood-wide">
            <Item media={CAT_FILM_WIDE} />
          </div>
        </div>
      )}
    </section>
  )
}
