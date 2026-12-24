import { useEffect, useRef, useState } from 'react'
import { lightMode, srcSetFor } from '../data/products'
import { TALL_FILMS, WIDE_FILMS, type BrandFilm } from '../data/brandMedia'
import { startsDeepLinked, useStore } from '../store'
import { asset } from '../shopifyAssets'
import { PlayPauseIcon, reducedMotion } from './LoopVideo'

/**
 * Tall screens (phones, tablets held upright) only ever see the middle of the wide
 * hero photo, so they get a square crop of it: the same framing at about half the
 * download. The theme preloads the matching file with the same media queries
 * (layout/theme.liquid), so keep the two in step.
 *
 * On the home page the theme also writes this whole section into the page as plain
 * HTML (snippets/mj-shell.liquid) so the photo and text show before the app has
 * loaded; the app then takes those elements over. Change the markup here and there
 * together: same elements, classes, text and image addresses. (The films are added
 * by the app only, inside the empty .hero-film layer both of them start with.)
 */
export const HERO_TALL = '(max-width: 900px) and (max-aspect-ratio: 39/50)'

/** Screens no wider than about square get the upright films, wider ones the wide film. */
export const TALL_FILM_SCREEN = '(max-aspect-ratio: 11/10)'

const shuffled = <T,>(list: T[]): T[] => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * The client's brand films for this screen, in a fresh random order on every visit
 * (src/data/brandMedia.ts). None for visitors whose device asks for less motion or
 * who are saving data: they keep the photo.
 */
function useHeroFilms(): BrandFilm[] {
  const [films, setFilms] = useState<BrandFilm[]>([])
  useEffect(() => {
    if (!window.matchMedia || reducedMotion() || lightMode) return
    const tall = window.matchMedia(TALL_FILM_SCREEN)
    const pick = () => setFilms(shuffled(tall.matches ? TALL_FILMS : WIDE_FILMS))
    pick()
    tall.addEventListener?.('change', pick)
    return () => tall.removeEventListener?.('change', pick)
  }, [])
  return films
}

type Slot = 0 | 1
const otherSlot = (s: Slot): Slot => (s === 0 ? 1 : 0)

/**
 * Two film players taking turns: while one plays, the next film is fetched into the
 * other a few seconds before the end, then faded in over it. A single film just loops.
 */
function FilmSlots({ films, run, onShow }: { films: BrandFilm[]; run: boolean; onShow: () => void }) {
  const a = useRef<HTMLVideoElement>(null)
  const b = useRef<HTMLVideoElement>(null)
  const players = [a, b]
  const single = films.length === 1
  // The film each player holds (its place in `films`), the one in front, and the one
  // it just replaced (kept underneath until the fade is over).
  const [held, setHeld] = useState<[number | null, number | null]>([0, null])
  const [front, setFront] = useState<Slot>(0)
  const [behind, setBehind] = useState<Slot | null>(null)
  const want = useRef<Slot | null>(null)
  const frontRef = useRef(front)
  frontRef.current = front

  // A new set (the screen was turned): start again from the first film.
  useEffect(() => {
    setHeld([0, null])
    setFront(0)
    setBehind(null)
    want.current = null
  }, [films])

  // Play or pause the film in front.
  useEffect(() => {
    const v = players[front].current
    if (!v) return
    if (run) v.play().catch(() => {})
    else v.pause()
  }, [run, front, held])

  // The next film was asked for before its player had it: start it once it does.
  useEffect(() => {
    const s = want.current
    if (s !== null && held[s] !== null && run) players[s].current?.play().catch(() => {})
  }, [held, run])

  const queueNext = (s: Slot) =>
    setHeld((h) => {
      const o = otherSlot(s)
      if (h[o] !== null || h[s] === null) return h
      const next: [number | null, number | null] = [...h]
      next[o] = (h[s]! + 1) % films.length
      return next
    })

  const onTime = (s: Slot) => {
    const v = players[s].current
    if (single || s !== frontRef.current || !v || !v.duration) return
    if (v.duration - v.currentTime < 4) queueNext(s)
  }

  const onEnded = (s: Slot) => {
    if (single || s !== frontRef.current) return
    const o = otherSlot(s)
    want.current = o
    queueNext(s)
    players[o].current?.play().catch(() => {})
  }

  const onPlaying = (s: Slot) => {
    onShow()
    if (s === frontRef.current) return
    // The next film has started: it fades in over the last one, which then goes.
    want.current = null
    const old = frontRef.current
    setBehind(old)
    setFront(s)
    window.setTimeout(() => {
      setBehind((x) => (x === old ? null : x))
      setHeld((h) => {
        const next: [number | null, number | null] = [...h]
        if (frontRef.current !== old) next[old] = null
        return next
      })
    }, 1400)
  }

  return (
    <>
      {([0, 1] as Slot[]).map((s) => {
        const i = held[s]
        if (i === null || !films[i]) return null
        return (
          <video
            key={s}
            ref={players[s]}
            className={s === front ? 'front' : s === behind ? 'behind' : ''}
            src={films[i].src}
            muted
            playsInline
            loop={single}
            preload="auto"
            onPlaying={() => onPlaying(s)}
            onTimeUpdate={() => onTime(s)}
            onEnded={() => onEnded(s)}
          />
        )
      })}
    </>
  )
}

export default function Hero() {
  const { scrollToShop, state } = useStore()
  const films = useHeroFilms()
  const hasFilms = films.length > 0
  const ref = useRef<HTMLElement>(null)
  // Films wait until the rest of the page has loaded, so they never slow it down.
  const [pageReady, setPageReady] = useState(false)
  const [inView, setInView] = useState(true)
  const [tabShown, setTabShown] = useState(true)
  const [userPaused, setUserPaused] = useState(false)
  const [showing, setShowing] = useState(false)

  useEffect(() => {
    if (!hasFilms) return
    if (document.readyState === 'complete') {
      setPageReady(true)
      return
    }
    const go = () => setPageReady(true)
    window.addEventListener('load', go, { once: true })
    const t = window.setTimeout(go, 6000)
    return () => {
      window.removeEventListener('load', go)
      window.clearTimeout(t)
    }
  }, [hasFilms])

  useEffect(() => {
    const el = ref.current
    if (!hasFilms || !el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.05 })
    io.observe(el)
    return () => io.disconnect()
  }, [hasFilms])

  useEffect(() => {
    const onChange = () => setTabShown(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])

  // Nothing plays behind a piece's window, the bag or the search panel.
  const covered = state.quickViewId !== null || state.drawerOpen || state.wishlistOpen || state.searchOpen
  const run = hasFilms && pageReady && inView && tabShown && !covered && !userPaused
  // Nothing is even downloaded until the hero is first seen: a visitor who arrives on
  // a piece's link, or further down the page, doesn't fetch films they can't see.
  const [started, setStarted] = useState(false)
  useEffect(() => {
    if (hasFilms && pageReady && inView && tabShown && !covered) setStarted(true)
  }, [hasFilms, pageReady, inView, tabShown, covered])

  return (
    <section ref={ref} className="hero-photo" aria-label="Minimalist Jewellery">
        <h1 className="sr-only">Minimalist Jewellery</h1>
        <picture>
          <source media={HERO_TALL} srcSet={asset('/img/hero-m.jpg')} />
          <img
            className="hero-photo-img"
            src={asset('/img/hero.png')}
            srcSet={srcSetFor(asset('/img/hero.png'), [1000, 1400, 1774])}
            sizes="(max-aspect-ratio: 9/5) 180vh, 100vw"
            alt="A woman wearing a fine pendant necklace and stud earrings in warm daylight"
            // First in line on the home page; on a product or category link the visitor
            // starts on that piece instead, so its photos go first.
            fetchPriority={startsDeepLinked ? 'low' : 'high'}
          />
        </picture>
        {/* The brand films (mood pictures, not pieces in the shop) fade in over the
            photo, under the cream wash that keeps the words readable. */}
        <div className={showing ? 'hero-film on' : 'hero-film'} aria-hidden="true">
          {hasFilms && started && <FilmSlots films={films} run={run} onShow={() => setShowing(true)} />}
        </div>
        <div className="hero-photo-scrim" aria-hidden />
        <div className="container hero-photo-inner">
          <div className="hero-photo-copy rise">
            <span className="eyebrow">TENNIS LINES · FANCY CUTS · COLOURED STONES</span>
            <p className="hero-photo-lede">Open any piece to see it from three angles — most of them on film too.</p>
            <div className="hero-ctas">
              <button className="btn-ink" onClick={scrollToShop}>
                Buy now
              </button>
              <a
                className="text-link"
                href="#new"
                onClick={(e) => {
                  e.preventDefault()
                  document.getElementById('new')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
              >
                New this season
              </a>
            </div>
          </div>
        </div>
        <button className="hero-scroll" onClick={scrollToShop} aria-label="Scroll to the collection">
          <span>Scroll</span>
          <span className="hero-scroll-line" aria-hidden />
        </button>
        {showing && (
          <button
            type="button"
            className="film-toggle top hero-film-toggle"
            onClick={() => setUserPaused((p) => !p)}
            aria-label={userPaused ? 'Play the background film' : 'Pause the background film'}
          >
            <PlayPauseIcon paused={userPaused} />
          </button>
        )}
    </section>
  )
}
