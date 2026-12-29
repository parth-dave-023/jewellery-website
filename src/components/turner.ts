/**
 * What turns a piece by hand (see Turntable.tsx). Every piece's film is one slow, even
 * turn, so a moment of the film is an angle: this picks pictures out of the film while it
 * loads, keeps them, and shows the one that belongs to where the piece has been turned to.
 *
 * Stepping back through a film is slow on a cheap phone. With the pictures kept, turning
 * is instant in both directions; the moment the piece rests, the film itself gives that
 * very angle, sharper.
 */

/** All the way round takes 20 seconds of film. */
const DEGREES_PER_SECOND = 18
/** The last moments of a turn are left out: two of the client's films end on black. */
const TAIL = 0.12
/** The pictures kept of a whole turn: one every four degrees. */
const STEP = 4
/** The turn it makes as it opens takes at least this long, slowing down towards its end. */
const OPENING = 2400
/** How far a flick carries: the seconds in which it loses about two thirds of its speed. */
const GLIDE = 0.55
/** The size of the picture on show: that of the film. */
const FULL = 720

export interface TurnerParts {
  video: HTMLVideoElement
  /** Where the piece is drawn. */
  canvas: HTMLCanvasElement
  /** Told about every new angle (0: its front; the film turns the front to the left), and whether it rests there. */
  onTurn: (angle: number, resting: boolean) => void
  /** How much of the turn has arrived, from 0 to 1. */
  onLoad: (part: number) => void
  /** The film's first picture is on show. */
  onShown: () => void
  /** It turns by itself, or no longer does. */
  onSpin: (spinning: boolean) => void
  /** Nothing to show: the film didn't come (`failed`), or the browser wants a press first. */
  onStuck: (failed: boolean) => void
}

/**
 * asleep:  not loaded (off the screen, or the browser wants a press before it loads a film)
 * waking:  asked for, nothing to show yet
 * opening: once round, as the pictures arrive
 * playing: turning calmly by itself
 * held:    in the visitor's hand
 * gliding: let go with a flick, slowing down
 * still:   at rest
 */
type Mode = 'asleep' | 'waking' | 'opening' | 'playing' | 'held' | 'gliding' | 'still'

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

export class Turner {
  private angle = 0
  private mode: Mode = 'asleep'
  /** The film, and the seconds of it that show this metal. */
  private src = ''
  private from = 0
  private to = 0
  private visible = false
  /** Goes up whenever what is on show changes, so that work for what was there before stops. */
  private run = 0
  private kept: (HTMLCanvasElement | undefined)[] = []
  private filling = false
  private frame = 0
  private timer = 0
  /** How far it has been turned since it was taken hold of, and when: that gives its speed. */
  private moves: { at: number; turned: number }[] = []
  private readonly ctx: CanvasRenderingContext2D | null
  /** White at the sides and the top: a shadow or a chain that runs out of the film's picture fades into the page. */
  private readonly edges: CanvasGradient[] = []

  constructor(
    private readonly parts: TurnerParts,
    /** Size of the pictures kept, in pixels. */
    private readonly size: number,
    /** Turns by itself, until somebody takes hold of it. */
    private spin: boolean,
  ) {
    parts.canvas.width = parts.canvas.height = FULL
    this.ctx = parts.canvas.getContext('2d')
    for (const [x, y, stops] of [[FULL, 0, [1, 0, 0, 1]], [0, FULL, [1, 0, 0, 0]]] as const) {
      const edge = this.ctx?.createLinearGradient(0, 0, x, y)
      stops.forEach((white, i) => edge?.addColorStop([0, 0.07, 0.93, 1][i], `rgba(255, 255, 255, ${white})`))
      if (edge) this.edges.push(edge)
    }
  }

  /** The seconds of film there are to turn through. */
  private get length() {
    return this.to - this.from - TAIL
  }

  /** How far the film goes round, in degrees: all the way, but for two of the client's films. */
  private get range() {
    return this.to - this.from >= 19.9 ? 360 : Math.floor(this.length * DEGREES_PER_SECOND)
  }

  /** The piece can be turned on and on: from its last picture to its first is a small step at most. */
  private get endless() {
    return this.range > 300
  }

  /** Puts a piece on it; the same one in another metal stays at its angle. */
  show(src: string, from: number, to: number) {
    const same = src === this.src
    if (same && from === this.from && to === this.to) return
    this.halt()
    this.drop()
    this.src = src
    this.from = from
    this.to = to
    this.angle = same ? this.tidy(this.angle) : 0
    if (same && this.mode !== 'asleep' && this.mode !== 'waking') {
      this.mode = 'still'
      if (this.visible) void this.fill()
    } else {
      this.mode = 'asleep'
      if (this.visible) void this.wake()
    }
  }

  /** On the screen or not. Off it nothing moves or loads, and the pictures kept are let go. */
  setVisible(visible: boolean) {
    if (visible === this.visible) return
    this.visible = visible
    if (!this.src) return
    if (!visible) {
      this.halt()
      this.drop()
      this.mode = this.mode === 'asleep' || this.mode === 'waking' ? 'asleep' : 'still'
    } else if (this.mode === 'asleep') void this.wake()
    else void this.fill()
  }

  end() {
    this.halt()
    this.drop()
    this.src = ''
    this.parts.video.removeAttribute('src')
    this.parts.video.load()
  }

  /* ---- in the visitor's hand ---- */

  /** Sets it turning by itself, or stops it. */
  toggle() {
    if (this.mode === 'asleep') return void this.wake()
    this.setSpin(!this.spin)
    if (this.mode === 'waking' || this.filling) return // it goes on from there once all of it has arrived
    if (this.spin) this.play()
    else this.rest()
  }

  take() {
    if (this.mode === 'asleep') return // the end of the press wakes it: only that lets an iPhone start a film
    this.setSpin(false)
    if (this.mode === 'waking') return
    this.still()
    this.mode = 'held'
    this.moves = [{ at: performance.now(), turned: 0 }]
  }

  /** Turned by this many degrees. */
  turn(by: number) {
    if (this.mode !== 'held') this.take() // it has only just arrived
    if (this.mode !== 'held') return
    this.draw(this.angle + by)
    const at = performance.now()
    const turned = this.moves[this.moves.length - 1].turned + by
    this.moves = [...this.moves.filter((m) => at - m.at < 90), { at, turned }]
  }

  /** Let go: after a flick it glides on. */
  release() {
    if (this.mode === 'asleep') return void this.wake()
    if (this.mode !== 'held') return
    let before = performance.now()
    const recent = this.moves.filter((m) => before - m.at < 90)
    const turned = recent.length > 1 ? recent[recent.length - 1].turned - recent[0].turned : 0
    let speed = turned && Math.max(-900, Math.min(900, (turned * 1000) / (before - recent[0].at)))
    if (Math.abs(speed) < 25) return this.rest()
    this.mode = 'gliding'
    const glide = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - before) / 1000))
      before = now
      speed *= Math.exp(-dt / GLIDE)
      this.draw(this.angle + speed * dt)
      const atItsEnd = !this.endless && (this.angle <= 0 || this.angle >= this.range)
      if (Math.abs(speed) < 9 || atItsEnd) this.rest()
      else this.frame = requestAnimationFrame(glide)
    }
    this.frame = requestAnimationFrame(glide)
  }

  /** Turned a little: by an arrow key, or a swipe on a trackpad. */
  nudge(by: number) {
    this.setSpin(false)
    if (this.mode === 'asleep') return void this.wake()
    if (this.mode === 'waking') return
    this.still()
    this.mode = 'still'
    this.draw(this.angle + by)
    this.timer = window.setTimeout(() => this.rest(), 140)
  }

  /** Turned to its front. */
  front() {
    this.nudge(-this.angle)
  }

  /* ---- the film ---- */

  private seek(t: number) {
    const { video } = this.parts
    return new Promise<void>((done) => {
      if (video.currentTime === t && !video.seeking && video.readyState >= 2) return done()
      const there = () => {
        if (video.seeking) return // that was an earlier one
        video.removeEventListener('seeked', there)
        done()
      }
      video.addEventListener('seeked', there)
      video.currentTime = t
    })
  }

  private timeOf(angle: number) {
    return this.from + Math.min(this.length, Math.max(0, angle / DEGREES_PER_SECOND))
  }

  /** Starts loading. An iPhone only does so for a film that has been told to play. */
  private async wake() {
    const { video, onStuck } = this.parts
    const run = ++this.run
    this.mode = 'waking'
    video.preload = 'auto'
    // Straight to its part ("#t="), not from the film's start.
    video.src = `${this.src}#t=${this.from}`
    video.load()
    const loaded = new Promise<boolean>((done) => {
      video.addEventListener('loadeddata', () => done(true), { once: true })
      video.addEventListener('error', () => done(false), { once: true })
    })
    let refused = false
    try {
      await video.play()
      if (run === this.run) video.pause()
    } catch (e) {
      refused = (e as DOMException)?.name === 'NotAllowedError'
    }
    // Refused (say, by an iPhone saving its battery): some browsers load it all the same, the rest wait for a press.
    const ok = await (refused ? Promise.race([loaded, wait(4000)]) : loaded)
    if (run !== this.run) return
    if (ok) {
      this.mode = this.spin ? 'opening' : 'still'
      void this.fill()
    } else {
      this.mode = 'asleep'
      onStuck(ok === false)
    }
  }

  /** Picks the turn's pictures out of the film, those nearest to the angle on show first. */
  private async fill() {
    if (this.filling) return
    const run = ++this.run
    const { video, onLoad, onShown } = this.parts
    this.filling = true
    video.pause()
    const count = this.endless ? Math.ceil(this.range / STEP) : Math.floor(this.range / STEP) + 1
    if (this.kept.length !== count) this.kept = Array(count).fill(undefined)
    // First the angle it is at: the very same one, when the metal changes.
    await this.seek(this.timeOf(this.angle))
    if (run !== this.run) return
    this.paint(video)
    onShown()
    const start = performance.now()
    let done = this.kept.filter(Boolean).length
    for (let i = this.missing(); i >= 0; i = this.missing()) {
      await this.seek(this.timeOf(i * STEP))
      if (run !== this.run) return
      this.kept[i] = this.copy(video)
      onLoad(++done / count)
      if (this.mode === 'opening') {
        const due = start + OPENING * (1 - Math.sqrt(1 - i / count))
        if (due > performance.now()) await wait(due - performance.now())
        if (run !== this.run) return
      }
      // Asked again: it may have been taken hold of meanwhile.
      if ((this.mode as Mode) === 'opening') this.draw(i * STEP)
      else if (this.mode === 'held' || this.mode === 'gliding') this.draw(this.angle)
    }
    this.filling = false
    if (this.mode === 'held' || this.mode === 'gliding') return
    if (this.spin) this.play()
    else this.rest()
  }

  /** The picture still missing that is nearest to the angle on show, looking ahead first (-1: none is). */
  private missing(): number {
    return this.nearest((i) => !this.kept[i])
  }

  /** The number of the picture nearest to the angle on show for which this is true. */
  private nearest(is: (i: number) => boolean): number {
    const n = this.kept.length
    const here = Math.round(this.angle / STEP)
    for (let d = 0; d <= n; d++) {
      for (const i of [here + d, here - d]) {
        const at = this.endless ? ((i % n) + n) % n : i
        if (at >= 0 && at < n && is(at)) return at
      }
    }
    return -1
  }

  /** Turning calmly by itself: simply the film, round and round. */
  private play() {
    const { video } = this.parts
    this.still()
    this.mode = 'playing'
    const run = this.run
    const going = () => this.mode === 'playing' && run === this.run
    const next = (f: () => void) => {
      if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(f)
      else requestAnimationFrame(f)
    }
    const again = () => {
      video.currentTime = this.from
    }
    // The last metal's part ends with the film, should a busy phone let it run that far.
    video.onended = () => {
      if (!going()) return
      again()
      video.play().then(() => next(tick), () => {})
    }
    const tick = () => {
      if (!going()) return
      const t = video.currentTime - this.from
      if (t >= this.length || t < -0.2) again()
      else if (!video.seeking) {
        this.paint(video)
        this.angle = this.tidy(t * DEGREES_PER_SECOND)
        this.parts.onTurn(this.angle, false)
      }
      next(tick)
    }
    video.currentTime = this.timeOf(this.angle)
    video.play().then(
      () => next(tick),
      () => {
        if (!going()) return
        this.setSpin(false)
        this.rest()
      },
    )
  }

  /** At rest: the film gives this very angle, sharper than the pictures kept. */
  private rest() {
    this.still()
    this.mode = 'still'
    this.parts.onTurn(this.angle, true)
    if (this.filling) return
    const run = this.run
    const at = this.angle
    void this.seek(this.timeOf(at)).then(() => {
      if (run === this.run && this.mode === 'still' && this.angle === at) this.paint(this.parts.video)
    })
  }

  /** Stops whatever is moving it. */
  private still() {
    cancelAnimationFrame(this.frame)
    window.clearTimeout(this.timer)
    if (this.mode === 'playing') this.parts.video.pause()
  }

  /** Stops everything, the loading too. */
  private halt() {
    this.still()
    this.run++
    this.filling = false
    this.parts.video.pause()
  }

  private setSpin(spin: boolean) {
    if (spin === this.spin) return
    this.spin = spin
    if (!spin && this.mode === 'opening') this.mode = 'still'
    this.parts.onSpin(spin)
  }

  /* ---- the pictures ---- */

  private tidy(angle: number) {
    const { range } = this
    return this.endless ? ((angle % range) + range) % range : Math.max(0, Math.min(range, angle))
  }

  private draw(angle: number) {
    this.angle = this.tidy(angle)
    const picture = this.kept[this.nearest((i) => !!this.kept[i])]
    if (picture) this.paint(picture)
    this.parts.onTurn(this.angle, false)
  }

  private paint(picture: CanvasImageSource) {
    const { ctx } = this
    if (!ctx) return
    ctx.drawImage(picture, 0, 0, FULL, FULL)
    for (const edge of this.edges) {
      ctx.fillStyle = edge
      ctx.fillRect(0, 0, FULL, FULL)
    }
  }

  private copy(video: HTMLVideoElement) {
    const c = document.createElement('canvas')
    c.width = c.height = this.size
    c.getContext('2d')?.drawImage(video, 0, 0, this.size, this.size)
    return c
  }

  /** Lets the pictures go. A canvas without a size takes no memory, and phones have little to spare. */
  private drop() {
    for (const c of this.kept) if (c) c.width = c.height = 0
    this.kept = []
  }
}
