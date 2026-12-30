import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { displayName, lightMode, posterWidth, sized, type Product } from '../data/products'
import { PlayIcon } from './Icons'
import { PlayPauseIcon, reducedMotion } from './LoopVideo'

/** Longer than this without a picture on a slow connection, and the lighter copy of the film takes over (milliseconds). */
const PATIENCE = 3500
/** This long without anything arriving: it isn't coming. */
const GIVE_UP = 15000

/** The connection is known to be too slow for the sharper copy. (A browser that has only just started guesses 1.5.) */
const slowLine = (): boolean => {
  const { downlink } = (navigator as Navigator & { connection?: { downlink?: number } }).connection ?? {}
  return lightMode || (downlink !== undefined && downlink < 1.2)
}

/**
 * The film of a piece, in its window. One film shows the piece in one gold after another, so
 * only this metal's part of it plays, round and round. Until the film shows that part, the photo
 * of the piece in this metal does: the wrong gold is never seen, not even for a moment.
 *
 * It works like the piece to turn by hand (Turntable.tsx): one button to stop it and a line to
 * drag, here along the film. A tap on the film stops it too. Without sound, as the films have none.
 */
export default function PieceFilm({ product, asked }: {
  product: Product
  /** They pressed "Video". Those who only came past it, and whose device asks for less motion or to save data, press play first. */
  asked: boolean
}) {
  const film = product.video!
  const [from, end] = film.part ?? [0, Infinity]
  const video = useRef<HTMLVideoElement>(null)
  const line = useRef<HTMLInputElement>(null)
  /** Where in the film the line was dragged to last, while it is being dragged. */
  const wanted = useRef<number | null>(null)

  const [paused, setPaused] = useState(() => !asked && (reducedMotion() || lightMode))
  /** loading: its picture isn't there yet; on: it is; failed: it didn't come. */
  const [state, setState] = useState<'loading' | 'on' | 'failed'>('loading')
  /** It has run dry in the middle and waits for more. */
  const [waiting, setWaiting] = useState(false)
  const [light, setLight] = useState(slowLine)
  const [started, setStarted] = useState(!paused)
  const [tries, setTries] = useState(0)
  const now = useRef({ paused, from, end })
  now.current = { paused, from, end }

  const src = (light && film.light) || film.src
  /** The last moment to show: a film can be a little shorter than its parts add up to. */
  const until = () => Math.min(now.current.end, video.current?.duration || Infinity)

  const play = () => {
    video.current?.play().catch((e: Error) => {
      // The browser wants a press first (a phone saving its battery): then the button waits for one.
      if (e.name === 'NotAllowedError') setPaused(true)
    })
  }

  // Another gold: the same film from another moment. Its photo is there meanwhile.
  useLayoutEffect(() => {
    const v = video.current!
    setState((s) => (s === 'failed' ? s : 'loading'))
    if (v.readyState > 0) v.currentTime = from
  }, [from])

  // A lighter copy, or once more after a failure, goes on from where it was.
  useEffect(() => {
    const v = video.current!
    if (!started) return
    const at = v.currentTime
    const start = Math.max(now.current.from, at < now.current.end ? at : 0)
    v.src = `${src}#t=${start.toFixed(2)}`
    if (!now.current.paused) play()
    // Taken away, the browser stops fetching it.
    return () => {
      v.removeAttribute('src')
      v.load()
    }
  }, [src, started, tries])

  // Its picture, frame by frame: shown once it is this gold's, back to the start of its part at the end, and the line along with it.
  useEffect(() => {
    const v = video.current!
    let frame = 0
    const tick = () => {
      frame = requestAnimationFrame(tick)
      const { from } = now.current
      const last = until()
      const inPart = v.currentTime >= from - 0.02 && v.currentTime < last
      if (v.readyState >= 2 && !v.seeking) {
        if (inPart) setState('on')
        if (wanted.current === null && (v.currentTime >= last - 0.06 || v.currentTime < from - 0.3)) v.currentTime = from
      }
      const length = Number.isFinite(last) ? last - from : 0
      if (length && line.current && wanted.current === null) {
        const at = Math.max(0, Math.min(length, v.currentTime - from))
        line.current.max = String(length)
        line.current.value = String(at)
        line.current.style.setProperty('--at', (at / length).toFixed(4))
        line.current.setAttribute('aria-valuetext', `${Math.round(at)} of ${Math.round(length)} seconds`)
      }
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [])

  // Nothing to see for too long: the lighter copy; and if nothing arrives at all, it says so.
  const held = started && !paused && state !== 'failed' && (state === 'loading' || waiting)
  useEffect(() => {
    if (!held) return
    const v = video.current!
    let last = Date.now()
    const arrives = () => (last = Date.now())
    v.addEventListener('progress', arrives)
    const lighter = film.light && !light ? window.setTimeout(() => setLight(true), PATIENCE) : 0
    const watch = window.setInterval(() => Date.now() - last > GIVE_UP && setState('failed'), 1000)
    return () => {
      v.removeEventListener('progress', arrives)
      window.clearTimeout(lighter)
      window.clearInterval(watch)
    }
  }, [held, light, src])

  const onError = () => {
    // Taken away by the page itself (see above): not a failure.
    if (!video.current?.getAttribute('src')) return
    if (tries < 2) window.setTimeout(() => setTries((n) => n + 1), 700)
    else setState('failed')
  }

  const toggle = () => {
    if (state === 'failed') return
    setStarted(true)
    setPaused(!paused)
    if (paused && started) play()
    else video.current?.pause()
  }
  const again = () => {
    setState('loading')
    setPaused(false)
    setStarted(true)
    setTries((n) => n + 1)
  }

  /** To this many seconds from its start. While the film is still finding one place, only the last one asked for counts. */
  const goTo = (seconds: number) => {
    const v = video.current!
    const { from } = now.current
    wanted.current = from + Math.max(0, Math.min(until() - from - 0.1, seconds))
    line.current?.style.setProperty('--at', (seconds / (until() - from)).toFixed(4))
    if (!v.seeking) v.currentTime = wanted.current
  }
  const letGo = () => {
    if (wanted.current === null) return
    const v = video.current!
    v.currentTime = wanted.current
    wanted.current = null
    if (!now.current.paused) play()
  }
  useEffect(() => {
    // "change" comes when the handle is let go; Preact's own onChange already comes while it moves.
    const l = line.current!
    l.addEventListener('change', letGo)
    return () => l.removeEventListener('change', letGo)
  }, [])
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const at = Number(e.currentTarget.value)
    const to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, PageUp: at + 5, PageDown: at - 5, Home: 0, End: Infinity }[e.key]
    if (to === undefined) return
    e.preventDefault()
    goTo(to)
    letGo()
  }

  const name = displayName(product)
  const shows = film.shows ?? product.shownIn
  const still = product.images[0]
  const hint = state === 'failed' ? 'It didn’t load' : started && (state === 'loading' || waiting) ? 'Loading…' : shows ? `Shown in ${shows.toLowerCase()}` : ''
  const waits = state === 'failed' || !started

  return (
    <div className={`turn piece-film is-${state}`}>
      <div className="film-piece" onClick={toggle}>
        <video
          ref={video}
          muted
          playsInline
          disablePictureInPicture
          loop={!film.part}
          preload="auto"
          aria-label={`Video of ${name}`}
          onError={onError}
          onWaiting={() => setWaiting(true)}
          onPlaying={() => setWaiting(false)}
          onSeeked={(e) => {
            if (wanted.current !== null && Math.abs(e.currentTarget.currentTime - wanted.current) > 0.05) e.currentTarget.currentTime = wanted.current
          }}
          onEnded={(e) => {
            e.currentTarget.currentTime = now.current.from
            play()
          }}
        />
        {still && <img src={sized(still, posterWidth(900))} alt="" decoding="async" />}
        {state === 'failed' ? (
          <button type="button" className="btn-outline turn-start" onClick={again}>
            Try again
          </button>
        ) : (
          paused && (
            <span className="film-play" aria-hidden>
              <PlayIcon size={30} />
            </span>
          )
        )}
      </div>
      <div className="turn-bar">
        <button
          type="button"
          className="icon-btn turn-play"
          aria-label={paused ? 'Play the video' : 'Pause the video'}
          disabled={state === 'failed'}
          onClick={toggle}
        >
          <PlayPauseIcon paused={paused} />
        </button>
        <span className="turn-mid">
          <input
            ref={line}
            type="range"
            className="slider film-slider"
            style={{ '--at': 0 } as CSSProperties}
            min={0}
            max={20}
            step="any"
            defaultValue="0"
            disabled={waits}
            aria-label="Place in the video"
            onInput={(e) => {
              if (wanted.current === null) video.current?.pause()
              goTo(Number(e.currentTarget.value))
            }}
            onKeyDown={onKey}
          />
          <span className="turn-hint">{hint}</span>
        </span>
      </div>
    </div>
  )
}

/** The video's place in the strip while a photo is on show: the same picture, so that nothing jumps when it starts. */
export function FilmStill({ product }: { product: Product }) {
  const still = product.images[0]
  return (
    <div className="turn piece-film">
      <div className="film-piece">
        {still && <img src={sized(still, posterWidth(900))} alt="" loading="lazy" decoding="async" />}
        <span className="film-play">
          <PlayIcon size={30} />
        </span>
      </div>
      <div className="turn-bar" />
    </div>
  )
}
