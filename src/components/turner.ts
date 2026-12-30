/**
 * What turns a piece by hand (see Turntable.tsx). Its pictures were taken out of the piece's
 * own film beforehand, and lie in one file for each piece (README, "Turn it yourself"): for
 * every gold a small picture for each 1.8 degrees, and a sharp one for each 3.6.
 *
 * The small ones come in four rounds, each filling the gaps of the one before. After the first
 * round, a fraction of a second, the piece can be turned all the way; from there it only gets
 * smoother. While it moves, the two pictures nearest to its angle are blended. When it rests,
 * the sharp one of that angle is fetched and fades in.
 */

/** Where the pictures of a piece in one gold are: the bytes of the file that hold its small ones. The sharp ones follow. */
export interface TurnFile {
  src: string
  from: number
  to: number
}

type Picture = ImageBitmap | HTMLImageElement
type Bytes = Uint8Array<ArrayBuffer>

/** Degrees from one small picture to the next. */
const STEP = 1.8
/** The rounds the small pictures come in: every 8th, starting with the first; then those half-way between; and so on. */
const ROUNDS = [[8, 0], [8, 4], [4, 2], [2, 1]] as const
const FIRST = ROUNDS[0][0]
/** There is a sharp picture for every second small one. */
const PER_SHARP = 2
/** The sharp ones are this large at most, and so is the picture on show. */
const SHARPEST = 860

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))
const mod = (a: number, n: number) => ((a % n) + n) % n

/* ---------------- The pictures of one gold ---------------- */

/** Asks for some bytes of a file. A server that can't do that sends all of it: then `skip` bytes come before them. */
const askFor = async (src: string, from: number, to: number, signal?: AbortSignal) => {
  const answer = await fetch(src, { headers: { Range: `bytes=${from}-${to}` }, signal })
  if (!answer.ok || !answer.body) throw new Error(`${answer.status}`)
  return { answer, skip: answer.status === 206 ? 0 : from }
}

/** Fetches a gold's pictures and keeps them as they came: packed, about a megabyte and a half. */
class Reel {
  /** The small pictures that are here, by their place in the turn. */
  readonly small: (Bytes | undefined)[] = []
  /** How many of them are here, and how many there are (0: not known yet). */
  here = 0
  count = 0
  /** Where each sharp picture starts in the file, and at the end of the list where the last one ends. */
  sharpAt: number[] = []
  /** The film goes all the way round. */
  whole = true
  failed = false
  /** Told whenever more of them are here, or when they don't come. */
  readonly told = new Set<() => void>()
  private readonly sharp: (Bytes | undefined)[] = []
  private readonly data: Bytes
  private order: number[] = []
  private got = 0
  private read = 0
  private loading?: AbortController

  constructor(readonly file: TurnFile) {
    this.data = new Uint8Array(file.to - file.from + 1)
  }

  /** The first round is here: it can be turned all the way. */
  get able() {
    return this.count > 0 && this.here >= Math.ceil(this.count / FIRST)
  }

  /** Fetches the small ones, going on from where a dropped connection left off. */
  async load() {
    if (this.loading || this.got === this.data.length) return
    const stop = (this.loading = new AbortController())
    this.failed = false
    for (let tries = 0; this.got < this.data.length; ) {
      const before = this.got
      try {
        await this.stream(stop.signal)
      } catch {
        if (stop.signal.aborted) break
        tries = this.got > before ? 1 : tries + 1
        this.failed = tries > 3
        if (this.failed) break
        await wait(400 * 2 ** tries)
      }
    }
    this.loading = undefined
    if (this.failed) this.tell()
  }

  stop() {
    this.loading?.abort()
  }

  private async stream(signal: AbortSignal) {
    const { src, from, to } = this.file
    const { answer, skip } = await askFor(src, from + this.got, to, signal)
    const reader = answer.body!.getReader()
    let before = skip
    while (this.got < this.data.length) {
      const { done, value } = await reader.read()
      if (done) throw new Error('cut off')
      const passed = Math.min(before, value.length)
      before -= passed
      const bytes = value.subarray(passed, passed + this.data.length - this.got)
      this.data.set(bytes, this.got)
      this.got += bytes.length
      this.unpack()
    }
    reader.cancel().catch(() => {})
  }

  /** Finds the pictures in what has arrived. It starts with "T1", the degrees it goes round (times ten), how many small
   *  and sharp pictures there are, and how long each sharp one is. Every small one comes after its own length. */
  private unpack() {
    const at = new DataView(this.data.buffer)
    if (!this.count) {
      if (this.got < 8) return
      if (at.getUint16(0) !== 0x5431) throw new Error('not a turn')
      const sharp = at.getUint16(6)
      if (this.got < 8 + 4 * sharp) return
      this.whole = at.getUint16(2) >= 3600
      this.count = at.getUint16(4)
      for (const [every, first] of ROUNDS) for (let i = first; i < this.count; i += every) this.order.push(i)
      let end = this.file.to + 1
      this.sharpAt = [end]
      for (let i = 0; i < sharp; i++) this.sharpAt.push((end += at.getUint32(8 + 4 * i)))
      this.read = 8 + 4 * sharp
      this.tell()
    }
    const before = this.here
    while (this.here < this.count && this.got >= this.read + 4) {
      const end = this.read + 4 + at.getUint32(this.read)
      if (this.got < end) break
      this.small[this.order[this.here++]] = this.data.subarray(this.read + 4, end)
      this.read = end
    }
    if (this.here > before) this.tell()
  }

  /** A sharp picture. Its neighbours come with it: a small move, and one of them is needed next. */
  async sharpOne(i: number): Promise<Bytes> {
    if (!this.sharp[i]) {
      const first = Math.max(0, i - 2)
      const last = Math.min(this.sharpAt.length - 2, i + 2)
      const from = this.sharpAt[first]
      const { answer, skip } = await askFor(this.file.src, from, this.sharpAt[last + 1] - 1)
      const bytes = new Uint8Array(await answer.arrayBuffer())
      for (let k = first; k <= last; k++) this.sharp[k] = bytes.slice(skip + this.sharpAt[k] - from, skip + this.sharpAt[k + 1] - from)
    }
    return this.sharp[i]!
  }

  private tell() {
    for (const f of this.told) f()
  }
}

/** The golds seen last: going back to one shows it at once. */
const REELS: Reel[] = []

const reelOf = (file: TurnFile): Reel => {
  const known = REELS.findIndex((r) => r.file.src === file.src && r.file.from === file.from)
  const reel = known >= 0 ? REELS.splice(known, 1)[0] : new Reel(file)
  REELS.unshift(reel)
  while (REELS.length > 4) REELS.pop()!.stop()
  return reel
}

/** Starts fetching a piece's pictures a moment before they are asked for: the pointer is on its button. */
export const warmUp = (file: TurnFile) => void reelOf(file).load()

const unpacked = async (bytes: Bytes): Promise<Picture> => {
  const blob = new Blob([bytes], { type: 'image/webp' })
  try {
    return await createImageBitmap(blob)
  } catch {
    // An older Safari only takes a picture from the page.
    const img = new Image()
    img.src = URL.createObjectURL(blob)
    try {
      await img.decode()
    } finally {
      URL.revokeObjectURL(img.src)
    }
    return img
  }
}

const letGoOf = (p?: Picture) => {
  if (p && 'close' in p) p.close()
}

/* ---------------- Turning them ---------------- */

/** Turning by itself: seconds for all the way round. */
const AROUND = 9
/** The turn it makes when it is first seen, in seconds. */
const OPENING = 4.4
/** How far a flick carries: the seconds in which it loses about two thirds of its speed. */
const GLIDE = 0.42
/** How closely it follows the hand, in seconds: just enough to take the jitter out. */
const FOLLOW = 0.035
/** How fast it comes to rest after a small move, in seconds. */
const REST = 0.09
/** The sharp picture fades in this fast, in milliseconds. */
const FADE = 170
/** One film stops a little short of all the way round: its last picture melts into its first over this many steps. */
const MELT = 5
/** To show that it can be turned it swings to and fro: how far, in steps, and for how many seconds. */
const SWING = { far: 9, time: 2.8 }
/** On a slow connection it doesn't wait longer than this for its opening turn, in milliseconds: it swings instead. */
const PATIENCE = 3000

export interface TurnerParts {
  /** Where the piece is drawn. */
  canvas: HTMLCanvasElement
  /** Told how far it is turned, in degrees: to the right of its front (more than 0) or to the left (less). */
  onTurn: (degrees: number) => void
  /** How far it can be turned to the left and to the right. */
  onEnds: (left: number, right: number) => void
  /** How much of it has arrived, from 0 to 1. */
  onLoad: (part: number) => void
  /** changing: another gold is on its way; shown: its first picture is there; ready: it can be turned all the way; failed: it didn't come. */
  onState: (state: 'changing' | 'shown' | 'ready' | 'failed') => void
  /** It turns by itself, or no longer does. */
  onSpin: (spinning: boolean) => void
  /** It swings to show that it can be turned: from -1 (left) to 1, and undefined when that is over. */
  onSwing: (at: number | undefined) => void
}

/**
 * still:    at rest
 * held:     in the visitor's hand, or following the slider
 * gliding:  let go, slowing down
 * playing:  turning calmly by itself
 * opening:  once round, when it is first seen
 * swinging: showing that it can be turned
 */
type Mode = 'still' | 'held' | 'gliding' | 'playing' | 'opening' | 'swinging'

/** Somebody has turned a piece on this visit: they know how. */
let known = false

export class Turner {
  private reel?: Reel
  /** Unpacked small pictures, by their place in the turn: the first round's, and those near its angle. */
  private readonly pictures = new Map<number, Picture>()
  /** The small and the sharp ones on their way. */
  private readonly busy = new Set<number>()
  private readonly asked = new Set<number>()
  /** The sharp picture unpacked last, and since when it is on show (0: it isn't). */
  private fine?: { of: number; picture: Picture; since: number }
  private mode: Mode = 'still'
  /** Where it is, in steps along the film, which turns the front to the left. It isn't put back to 0 after a round. */
  private at = 0
  /** Where the hand wants it. */
  private goal = 0
  /** Steps in a second: to have the next pictures ready. */
  private speed = 0
  /** The way it goes by itself: from where to where, since when, and how fast it slows down. */
  private way = { from: 0, to: 0, since: 0, time: GLIDE }
  private moves: { when: number; at: number }[] = []
  private frame = 0
  private before = 0
  private restTimer = 0
  private showTimer = 0
  private changing = 0
  private visible = false
  /** It has made its opening turn, or needn't any more. */
  private opened = false
  /** It has been asked for: what is put on it next is fetched at once. */
  private wanted = false
  private state?: 'shown' | 'ready' | 'failed'
  private readonly ctx: CanvasRenderingContext2D | null

  constructor(
    private readonly parts: TurnerParts,
    /** The visitor's device asks for less motion: it only turns when told to. */
    private readonly calm: boolean,
    /** How many pictures are unpacked at a time, and how many are kept. */
    private readonly most: { lanes: number; kept: number },
  ) {
    this.ctx = parts.canvas.getContext('2d')
  }

  /** Puts a piece on it. The same piece in another gold stays at its angle, and the gold before stays on show until this one is here. */
  show(file: TurnFile) {
    const last = this.reel
    if (last?.file.src === file.src && last.file.from === file.from) return
    last?.told.delete(this.more)
    if (this.mode !== 'playing') this.stop()
    if (last?.file.src !== file.src) this.at = 0
    this.empty()
    this.reel = reelOf(file)
    this.reel.told.add(this.more)
    window.clearTimeout(this.changing)
    if (last) {
      this.state = undefined
      this.parts.onLoad(0)
      // One seen a moment ago is there at once: nothing to say then.
      this.changing = window.setTimeout(() => !this.state && this.parts.onState('changing'), 120)
    }
    if (this.wanted) this.load()
    this.more()
  }

  /** Fetches it: it is on the screen, or soon will be. */
  load() {
    this.wanted = true
    if (this.state === 'failed') this.state = undefined
    void this.reel?.load()
  }

  /** On the screen or not. Off it nothing moves. */
  setVisible(visible: boolean) {
    if (visible === this.visible) return
    this.visible = visible
    window.clearTimeout(this.showTimer)
    if (visible) {
      this.load()
      if (this.mode === 'playing') this.start('playing')
      if (this.state === 'ready' && !this.opened) this.showHow(PATIENCE)
      this.more()
      this.go()
    } else {
      cancelAnimationFrame(this.frame)
      this.frame = 0
      if (this.mode === 'opening') this.opened = false
      if (this.mode !== 'playing') this.stop()
    }
  }

  /** The size it is drawn at, in the screen's own pixels. */
  fit(size: number) {
    const { canvas } = this.parts
    const now = Math.min(SHARPEST, Math.max(240, Math.round(size)))
    if (canvas.width === now || !this.ctx) return
    canvas.width = canvas.height = now
    this.ctx.imageSmoothingQuality = 'high'
    this.draw(performance.now())
  }

  end() {
    cancelAnimationFrame(this.frame)
    window.clearTimeout(this.restTimer)
    window.clearTimeout(this.showTimer)
    window.clearTimeout(this.changing)
    this.reel?.told.delete(this.more)
    this.reel = undefined
    this.visible = false
    this.empty()
  }

  /* ---- in the visitor's hand ---- */

  /** Taken hold of: whatever it was doing, it stops for that. */
  take() {
    known = this.opened = true
    this.setMode('held')
    this.goal = this.at
    this.moves = [{ when: performance.now(), at: this.goal }]
  }

  /** Turned by this many degrees, to the right or (less than 0) to the left. */
  turn(by: number) {
    if (this.mode !== 'held') this.take()
    this.goal -= by / STEP
    // A film that only goes half-way has two ends. Coming back from one works at once, however far past it the hand went.
    if (!this.round) this.goal = Math.max(0, Math.min(this.count - 1, this.goal))
    const when = performance.now()
    this.moves = [...this.moves.filter((m) => when - m.when < 80), { when, at: this.goal }]
    this.go()
  }

  /** Turned to this angle by the slider, the short way round. */
  turnTo(degrees: number) {
    if (this.mode !== 'held') this.take()
    const { round, at } = this
    const to = -degrees / STEP
    this.goal = round ? at + mod(to - at + round / 2, round) - round / 2 : to
    this.moves = []
    this.go()
  }

  /** Let go: after a flick it glides on. It comes to rest where there is a sharp picture. */
  release() {
    if (this.mode !== 'held') return
    const now = performance.now()
    const recent = this.moves.filter((m) => now - m.when < 80)
    const [first, last] = [recent[0], recent[recent.length - 1]]
    const flick = recent.length > 1 && now - last.when < 50 ? ((last.at - first.at) * 1000) / Math.max(8, last.when - first.when) : 0
    if (Math.abs(flick) < 12) this.glideTo(this.goal, REST)
    else this.glideTo(this.goal + Math.max(-320, Math.min(320, flick)) * GLIDE, GLIDE)
  }

  /** Turned a little, by a key: one press after the other adds up. */
  nudge(by: number) {
    known = this.opened = true
    this.glideTo((this.mode === 'gliding' ? this.way.to : this.at) - by / STEP, REST)
  }

  /** Turned to its front. */
  front() {
    this.turnTo(0)
    this.glideTo(this.goal, REST * 2)
  }

  /** Sets it turning by itself, or stops it. */
  toggle() {
    this.opened = true
    if (this.mode === 'playing' || this.mode === 'opening') this.glideTo(this.at, REST)
    else this.start('playing')
  }

  /* ---- moving ---- */

  /** How many small pictures there are. */
  private get count() {
    return this.reel?.count || 360 / STEP
  }

  /** Steps in all the way round; 0 for the film of one piece that only goes half-way. */
  private get round() {
    const { count } = this
    return this.reel?.whole !== false ? count : count * STEP > 300 ? count - 1 + MELT : 0
  }

  private setMode(mode: Mode) {
    const itself = (m: Mode) => m === 'playing' || m === 'opening'
    const [before, now] = [itself(this.mode), itself(mode)]
    if (this.mode === 'swinging' && mode !== 'swinging') this.parts.onSwing(undefined)
    this.mode = mode
    if (before !== now) this.parts.onSpin(now)
  }

  private start(mode: 'playing' | 'opening' | 'swinging') {
    this.setMode(mode)
    this.way = { ...this.way, from: this.at, since: performance.now() }
    this.go()
  }

  private glideTo(to: number, time: number) {
    this.setMode('gliding')
    this.way = { from: this.at, to: this.sharpNear(to), since: performance.now(), time }
    this.go()
  }

  /** Stops it where it is; what it did only for show is undone. */
  private stop() {
    const show = this.mode === 'opening' || this.mode === 'swinging'
    this.at = this.goal = show ? this.way.from : this.sharpNear(this.at)
    this.setMode('still')
    this.speed = 0
  }

  /** The nearest place that has a sharp picture. */
  private sharpNear(at: number): number {
    const { round, count } = this
    const last = Math.floor((count - 1) / PER_SHARP) * PER_SHARP
    if (!round) return Math.max(0, Math.min(last, Math.round(at / PER_SHARP) * PER_SHARP))
    const rounds = Math.floor(at / round) * round
    const here = at - rounds
    if (here > last) return rounds + (here - last < round - here ? last : round)
    return rounds + Math.round(here / PER_SHARP) * PER_SHARP
  }

  private go() {
    window.clearTimeout(this.restTimer)
    if (this.frame || !this.visible) return
    this.before = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number) => {
    const seconds = Math.max(0.001, Math.min(0.05, (now - this.before) / 1000))
    this.before = now
    const was = this.at
    const moving = this.move(now, seconds)
    this.speed = moving ? (this.at - was) / seconds : 0
    if (moving && this.fine) this.fine.since = 0
    this.prepare()
    this.draw(now)
    if (moving || (this.fine?.since && now - this.fine.since < FADE)) this.frame = requestAnimationFrame(this.tick)
    else {
      this.frame = 0
      this.restTimer = window.setTimeout(() => void this.sharpen(), this.mode === 'held' ? 140 : 0)
    }
  }

  /** One frame's movement; false once it rests. */
  private move(now: number, seconds: number): boolean {
    const { way, round, count } = this
    const t = Math.max(0, (now - way.since) / 1000)
    switch (this.mode) {
      case 'held':
        this.at += (this.goal - this.at) * (1 - Math.exp(-seconds / FOLLOW))
        if (Math.abs(this.goal - this.at) > 0.02) return true
        this.at = this.goal
        return false
      case 'gliding':
        this.at = way.to + (way.from - way.to) * Math.exp(-t / way.time)
        if (Math.abs(way.to - this.at) > 0.03) return true
        this.at = way.to
        this.setMode('still')
        return false
      case 'playing': {
        // Softly off, then evenly. A film with two ends goes to and fro.
        const turned = (360 / STEP / AROUND) * (t < 0.6 ? (t * t) / 1.2 : t - 0.3)
        this.at = round ? way.from - turned : count - 1 - Math.abs(count - 1 - mod(way.from + turned * 0.8, 2 * (count - 1)))
        return true
      }
      case 'opening': {
        const part = Math.min(1, t / OPENING)
        this.at = round ? way.from - round * (0.5 - Math.cos(Math.PI * part) / 2) : way.from + (count - 1 - way.from) * Math.sin(Math.PI * part) ** 2
        if (part < 1) return true
        this.at = way.from
        this.setMode('still')
        this.showHow(450)
        return false
      }
      case 'swinging': {
        const part = Math.min(1, t / SWING.time)
        // Right, left, right and left again, more and then less. With two ends there is only one way to go.
        const x = Math.sin(part * Math.PI * 4) * Math.sin(part * Math.PI)
        this.at = round ? way.from - x * SWING.far : way.from + Math.abs(x) * SWING.far
        this.parts.onSwing(round ? x : -Math.abs(x))
        if (part < 1) return true
        this.at = way.from
        this.setMode('still')
        return false
      }
      default:
        return false
    }
  }

  /** Swings it, in a moment, unless they know already how to turn it. */
  private showHow(after: number) {
    window.clearTimeout(this.showTimer)
    if (known || this.calm) return
    this.showTimer = window.setTimeout(() => {
      if (!this.visible) return
      this.opened = true
      if (this.mode === 'still' && !known) this.start('swinging')
    }, after)
  }

  /* ---- the pictures ---- */

  /** More of them have arrived. */
  private readonly more = () => {
    const { reel } = this
    if (!reel) return
    if (reel.failed && !reel.able) this.say('failed')
    if (!reel.count) return
    this.parts.onLoad(reel.here / reel.count)
    const { round, count } = this
    if (round) this.parts.onEnds((-round / 2) * STEP, (round / 2) * STEP)
    else this.parts.onEnds((1 - count) * STEP, 0)
    this.prepare()
    if (this.mode === 'still' && !this.fine) void this.sharpen()
    // Once round, as soon as there are enough of them for that to look smooth.
    if (this.visible && !this.opened && !this.calm && this.mode === 'still' && reel.here >= Math.min(100, count)) {
      window.clearTimeout(this.showTimer)
      this.opened = true
      this.start('opening')
    }
  }

  private say(state: 'shown' | 'ready' | 'failed') {
    if (this.state === state || (this.state === 'ready' && state === 'shown')) return
    this.state = state
    this.parts.onState(state)
    if (state === 'ready' && !this.opened) this.showHow(PATIENCE)
  }

  /** Its place in the turn: from 0 up to all the way round. */
  private place(at = this.at): number {
    const { round, count } = this
    return round ? mod(at, round) : Math.max(0, Math.min(count - 1, at))
  }

  /** How far apart two places are, the short way round. */
  private between(a: number, b: number): number {
    const d = Math.abs(a - b)
    return this.round ? Math.min(d, this.round - d) : d
  }

  /** Unpacks the pictures it needs now and those it will need next. The first round's stay: however fast it is turned, there is one to show. */
  private prepare() {
    const { reel, busy, pictures, round, count } = this
    if (!reel?.count) return
    const { lanes } = this.most
    const unpack = (at: number) => {
      const i = round ? mod(at, round) : at
      const bytes = busy.size < lanes && !pictures.has(i) && !busy.has(i) && reel.small[i]
      if (!bytes) return
      busy.add(i)
      unpacked(bytes).then(
        (picture) => {
          if (reel !== this.reel) return letGoOf(picture)
          busy.delete(i)
          pictures.set(i, picture)
          this.trim()
          this.prepare()
          this.go()
        },
        () => busy.delete(i),
      )
    }
    const here = this.place()
    const now = Math.floor(here)
    unpack(now)
    unpack(now + 1)
    const forward = Math.sign(this.speed) || 1
    // Turned fast, it only needs every so many of them.
    const stride = Math.max(1, Math.abs(this.speed) / 60)
    for (let k = 1; k <= 7; k++) unpack(Math.round(here + forward * stride * k))
    for (let i = 0; i < count; i += FIRST) unpack(i)
    if (!this.speed) for (let k = 1; k <= 6; k++) unpack(now - k)
    let first = 0
    for (const i of pictures.keys()) if (i % FIRST === 0) first++
    if (first >= Math.ceil(count / FIRST)) this.say('ready')
  }

  /** Lets go of the pictures farthest away: phones have little memory to spare. */
  private trim() {
    const here = this.place()
    while (this.pictures.size > this.most.kept) {
      let far = -1
      for (const i of this.pictures.keys()) if (i % FIRST && (far < 0 || this.between(i, here) > this.between(far, here))) far = i
      if (far < 0) return
      letGoOf(this.pictures.get(far))
      this.pictures.delete(far)
    }
  }

  /** It rests: the sharp picture of this angle, fading in. */
  private async sharpen() {
    const { reel, fine } = this
    if (!reel?.count || !reel.sharpAt[1] || fine?.since) return
    const of = Math.min(reel.sharpAt.length - 2, Math.round(this.place(this.sharpNear(this.at)) / PER_SHARP))
    const show = (picture: Picture) => {
      this.fine = { of, picture, since: performance.now() }
      this.go()
    }
    if (fine?.of === of) return show(fine.picture)
    if (this.asked.has(of)) return
    this.asked.add(of)
    try {
      const picture = await unpacked(await reel.sharpOne(of))
      if (reel !== this.reel || this.speed || this.between(this.place(), of * PER_SHARP) > 1) return letGoOf(picture)
      letGoOf(this.fine?.picture)
      show(picture)
    } catch {
      // The small one stays.
    } finally {
      if (reel === this.reel) this.asked.delete(of)
    }
  }

  private draw(now: number) {
    const { pictures, round, count, fine } = this
    const here = this.place()
    const i = Math.min(count - 1, Math.floor(here))
    // Between the last picture and the first one.
    const seam = !!round && i === count - 1
    const j = seam ? 0 : Math.min(count - 1, i + 1)
    const part = (here - i) / (seam ? round - i : 1)
    const [a, b] = [pictures.get(i), pictures.get(j)]
    if (a && (b || part < 0.04)) {
      this.paint(a)
      if (b && part >= 0.04) this.paint(b, part)
    } else {
      let near = -1
      for (const k of pictures.keys()) if (near < 0 || this.between(k, here) < this.between(near, here)) near = k
      // After a change of gold the one before stays on show until there is one near enough.
      if (near >= 0 && (this.between(near, here) <= FIRST / 2 || this.reel?.able)) this.paint(pictures.get(near)!)
    }
    if (fine?.since) this.paint(fine.picture, Math.min(1, (now - fine.since) / FADE))
    const degrees = -here * STEP
    this.parts.onTurn(round && here > round / 2 ? degrees + round * STEP : degrees)
  }

  private paint(picture: Picture, clearness = 1) {
    const { ctx } = this
    if (!ctx) return
    const size = this.parts.canvas.width
    ctx.globalAlpha = Math.max(0, clearness)
    ctx.drawImage(picture, 0, 0, size, size)
    this.say('shown')
  }

  private empty() {
    for (const p of this.pictures.values()) letGoOf(p)
    this.pictures.clear()
    this.busy.clear()
    this.asked.clear()
    letGoOf(this.fine?.picture)
    this.fine = undefined
  }
}
