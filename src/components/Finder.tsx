import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { CATEGORY_TILES } from '../data/content'
import {
  METAL_DOTS,
  PHOTO_WIDTHS,
  SINGULAR,
  canHover,
  displayName,
  lightMode,
  seenIn,
  shopLink,
  sized,
  srcSetFor,
  type Card,
  type Product,
  type ProductType,
} from '../data/products'
import {
  KINDS,
  PURITY_NOTE,
  filtersOf,
  looksFor,
  metalsFor,
  pieceFor,
  piecesFor,
  possible,
  shapesFor,
  type Picks,
} from '../data/finder'
import { RING_SIZES } from '../data/fit'
import { nativeHtml } from '../native'
import { useStore } from '../store'
import DiamondIcon, { fetchStones } from './DiamondIcon'
import { ArrowIcon, CloseIcon, KindIcon } from './Icons'
import ProductCard from './ProductCard'
import { useSizerLink } from './RingSizer'
import { useWindow } from './useWindow'

/**
 * "Find your piece": what kind of piece, which style, which stone, which metal. Nothing is
 * chosen beforehand; every answer is a picture to tap, and a tap goes straight on to the next
 * question. Any of them can be skipped or gone back to, and the pieces that match can be
 * looked at whenever they like.
 *
 * It opens in a window from the home page (FinderBand), the menu and the picture at the top,
 * and by its own link, /#find-your-piece.
 */
export default function Finder() {
  const { state } = useStore()
  return state.finder ? <OpenFinder type={state.finder.type} /> : null
}

/** What makes a link open the finder. (In a new tab, or before the page is ready, its address does.) */
export function useFinderLink(type?: ProductType) {
  const { dispatch } = useStore()
  return {
    href: '/#find-your-piece',
    onClick: (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      dispatch({ type: 'openFinder', kind: type })
    },
  }
}

/** On the home page: the first question. An answer opens the window at the second one. */
export function FinderBand() {
  const { dispatch } = useStore()
  if (KINDS.length < 2) return null
  return (
    <section id="find-your-piece" className="findband" aria-labelledby="findband-title">
      <div className="container findband-inner">
        <div className="findband-copy">
          <span className="eyebrow">NOT SURE WHERE TO START?</span>
          <h2 id="findband-title">Find your piece</h2>
          <p>
            Choose the style, the stone and the metal you like, one at a time, and see the pieces that match. Not sure
            about one of them? Skip it.
          </p>
        </div>
        <div className="findband-ask">
          <h3 id="findband-ask">What are you looking for?</h3>
          <div className="findband-kinds" role="group" aria-labelledby="findband-ask">
            {KINDS.map((kind) => (
              <button key={kind} onClick={() => dispatch({ type: 'openFinder', kind })}>
                <KindIcon kind={kind} />
                <span>
                  {kind === 'Earrings' ? kind : `A ${SINGULAR[kind].toLowerCase()}`}
                  <ArrowIcon size={15} />
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/** "1 ring", "24 rings", "69 pairs of earrings", "294 pieces". */
const counted = (n: number, type?: ProductType): string =>
  type === 'Earrings' ? `${n} ${n === 1 ? 'pair' : 'pairs'} of earrings` : `${n} ${type ? (n === 1 ? SINGULAR[type] : type).toLowerCase() : n === 1 ? 'piece' : 'pieces'}`

const PICTURE = { widths: [400, 600, 800, 1000, 1200], sizes: '520px' }

/** The piece for the answers so far. Another one fades in over it once its photo is there; until then the old one is faint. */
function PiecePicture({ product }: { product: Product }) {
  const src = product.images[0]
  const [loaded, setLoaded] = useState<{ last: string; before?: string }>({ last: src })
  const under = loaded.last === src ? loaded.before : loaded.last
  const top = useRef<HTMLImageElement>(null)
  const isThere = () => setLoaded((l) => (l.last === src ? l : { last: src, before: l.last }))
  // Back to the piece before: its photo is still on the page, and doesn't say a second time that it has loaded.
  useLayoutEffect(() => {
    if (top.current?.complete && top.current.naturalWidth) isThere()
  }, [src])
  const photo = (url: string) => ({ src: sized(url, 800), srcSet: srcSetFor(url, PICTURE.widths), sizes: PICTURE.sizes, decoding: 'async' as const })
  return (
    <div className="piece-picture">
      {under && under !== src && <img key={under} {...photo(under)} className="leaving" alt="" />}
      <img key={src} ref={top} {...photo(src)} className={loaded.last === src ? '' : 'waiting'} alt={displayName(product)} onLoad={isThere} onError={isThere} />
    </div>
  )
}

/** One answer: a picture and what it is called. */
function Answer({ on, name, note, picture, onPick, onPoint }: {
  on: boolean
  name: ReactNode
  note?: string
  picture: ReactNode
  onPick: () => void
  /** The mouse is over it. */
  onPoint: () => void
}) {
  return (
    <button className={`answer ${on ? 'on' : ''}`} aria-pressed={on} onClick={onPick} onMouseEnter={() => canHover && onPoint()}>
      <span className="answer-in">
        <span className="answer-picture">{picture}</span>
        <span className="answer-words">
          <b>{name}</b>
          {note && <span>{note}</span>}
        </span>
      </span>
    </button>
  )
}

const small = (src: string | undefined, sizes: string) =>
  src && <img src={sized(src, 400)} srcSet={srcSetFor(src, PHOTO_WIDTHS.slice(0, 5))} sizes={sizes} alt="" decoding="async" />

const QUESTIONS = 4
/** After the last question: the pieces. */
const FOUND = QUESTIONS
/** The pieces shown in the window; all of them are in the shop. */
const MOST = 24
/** Long enough to see what was tapped before the next question comes, in milliseconds. */
const SEEN = 260

/** The questions worth asking: not one with a single answer, or when hardly any pieces are left to tell apart. */
const worthAsking = (step: number, picks: Picks): boolean =>
  step === 1 ? looksFor(picks).length > 1 : step === 2 ? shapesFor(picks).length > 1 && piecesFor(picks).length > 3 : step === 3 ? metalsFor(picks).length > 1 : true

const after = (step: number, picks: Picks): number => {
  let next = step + 1
  while (next < FOUND && !worthAsking(next, picks)) next++
  return next
}
const before = (step: number, picks: Picks): number => {
  let last = step - 1
  while (last > 0 && !worthAsking(last, picks)) last--
  return last
}

function OpenFinder({ type }: { type?: ProductType }) {
  const { state, dispatch, shopWithFilters } = useStore()
  const sizer = useSizerLink()
  const box = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(() => (type ? after(0, { type }) : 0))
  const [picks, setPicks] = useState<Picks>({ type })
  /** What the mouse is over: shown in the large picture, not chosen. */
  const [pointed, setPointed] = useState<Picks>({})
  const moving = useRef(0)
  // A piece's own window, a message or the sizer lies over it, and it is still there afterwards.
  const behind = state.quickViewId !== null || state.contact !== null || state.sizerOpen
  const close = () => dispatch({ type: 'closeFinder' })
  useWindow(box, close, behind)
  useEffect(() => {
    fetchStones()
    return () => window.clearTimeout(moving.current)
  }, [])

  const go = (to: number) => {
    window.clearTimeout(moving.current)
    moving.current = 0
    setStep(to)
    setPointed({})
  }
  // The next question is read out, and starts from the top.
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) title.current?.focus({ preventScroll: true })
    opened.current = true
    body.current?.scrollTo(0, 0)
  }, [step])

  /** One tap answers, and goes on. */
  const pick = (answer: Picks) => {
    if (moving.current) return
    const now = possible({ ...picks, ...answer })
    setPicks(now)
    setPointed({})
    moving.current = window.setTimeout(() => go(after(step, now)), SEEN)
  }
  const skip = () => {
    const now = { ...picks, ...[{}, { look: undefined }, { shape: undefined }, { metal: undefined }][step] }
    setPicks(now)
    go(after(step, now))
  }

  const cards = piecesFor(picks, state.metal)
  const kind = picks.type ? SINGULAR[picks.type].toLowerCase() : 'piece'
  const shown = pieceFor(possible({ ...picks, ...pointed }), state.metal)

  // The mouse can run over all the stones, so their photos are fetched ahead of it.
  useEffect(() => {
    if (!canHover || lightMode || step !== 2) return
    for (const shape of shapesFor(picks)) {
      const src = pieceFor({ ...picks, shape }, state.metal)?.images[0]
      if (!src) continue
      const img = new Image()
      img.fetchPriority = 'low'
      img.sizes = PICTURE.sizes
      img.srcset = srcSetFor(src, PICTURE.widths) ?? ''
    }
  }, [step])

  /** The answers so far: each one goes back to its question. */
  const soFar = ([
    [0, picks.type && SINGULAR[picks.type]],
    [1, picks.look?.name],
    [2, picks.shape],
    [3, picks.metal],
  ] as [number, string | undefined][]).filter((a): a is [number, string] => !!a[1] && a[0] !== step)

  const kindPicture = (t: ProductType) => {
    const piece = CATEGORY_TILES.find((c) => c.type === t)?.menuPiece
    return piece && seenIn(piece, state.metal).images[0]
  }
  const question = [
    {
      ask: 'What are you looking for?',
      note: 'Choose one to start. You can change it at any time.',
      answers: KINDS.map((t) => (
        <Answer
          key={t}
          on={t === picks.type}
          name={t}
          note={`${piecesFor({ type: t }).length} pieces`}
          picture={small(kindPicture(t), '(max-width: 700px) 46vw, 250px')}
          onPick={() => pick({ type: t })}
          onPoint={() => {}}
        />
      )),
      className: 'kinds',
    },
    {
      ask: picks.type === 'Earrings' ? 'Which style of earrings?' : `Which style of ${kind}?`,
      note: 'Choose the one you like best.',
      answers: looksFor(picks).map((look) => (
        <Answer
          key={look.name}
          on={look.name === picks.look?.name}
          name={look.name}
          note={look.note}
          picture={small(pieceFor({ type: picks.type, look }, state.metal)?.images[0], '(max-width: 700px) 96px, 150px')}
          onPick={() => pick({ look })}
          onPoint={() => setPointed({ look })}
        />
      )),
      className: 'looks',
    },
    {
      ask: 'Which stone shape?',
      note: 'How the stone is cut, seen from above.',
      answers: shapesFor(picks).map((shape) => (
        <Answer
          key={shape}
          on={shape === picks.shape}
          name={shape}
          picture={<DiamondIcon shape={shape} size={72} />}
          onPick={() => pick({ shape })}
          onPoint={() => setPointed({ shape })}
        />
      )),
      className: 'shapes',
    },
    {
      ask: 'Which metal?',
      note: PURITY_NOTE,
      answers: metalsFor(picks).map((metal) => (
        <Answer
          key={metal}
          on={metal === picks.metal}
          name={
            <>
              <span className="metal-dot" style={{ background: METAL_DOTS[metal] }} />
              {metal}
            </>
          }
          note={metal === 'Silver' ? 'Sterling silver. Shown in white gold.' : undefined}
          picture={small(pieceFor({ ...picks, metal })?.images[0], '(max-width: 700px) 44vw, 260px')}
          onPick={() => pick({ metal })}
          onPoint={() => setPointed({ metal })}
        />
      )),
      className: 'metals',
    },
  ][step]

  const inShop = filtersOf(picks)
  // Only a few match all the answers: others that match most of them may please them too.
  const near: Card[] =
    question || cards.length > 3
      ? []
      : [{ ...picks, shape: undefined }, { ...picks, look: undefined }]
          .flatMap((p) => piecesFor(p, state.metal))
          .filter((c, i, all) => all.findIndex((x) => x.key === c.key) === i && !cards.some((x) => x.key === c.key))
          .slice(0, 8)

  return (
    <div className={`overlay finder-overlay ${behind ? 'behind' : ''}`} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className={`finder rise ${question ? `asks-${question.className}` : 'found'}`} ref={box} role="dialog" aria-modal="true" aria-label="Find your piece" tabIndex={-1}>
        <div className="finder-head">
          {soFar.length === 0 && <span className="eyebrow">FIND YOUR PIECE</span>}
          {question && (
            <span className="finder-progress" style={{ '--part': (step + 1) / QUESTIONS } as CSSProperties}>
              <span className="finder-asks">Question </span>
              {step + 1} of {QUESTIONS}
            </span>
          )}
          {soFar.length > 0 && (
            <ul className="finder-so-far" aria-label="Your answers">
              {soFar.map(([at, answer]) => (
                <li key={at}>
                  <button onClick={() => go(at)} aria-label={`${answer}: change this answer`}>
                    {answer}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button className="icon-btn finder-close" aria-label="Close" onClick={close}>
            <CloseIcon />
          </button>
        </div>

        {question && step > 0 && shown && (
          <div className="finder-picture">
            <PiecePicture product={shown} />
            <p>{displayName(shown)}</p>
          </div>
        )}
        <div className="finder-body" ref={body}>
          {question ? (
            <>
              <h2 ref={title} tabIndex={-1}>
                {question.ask}
              </h2>
              <p className="finder-note">{question.note}</p>
              <div
                className="answers"
                style={{ '--cols': question.answers.length < 5 ? question.answers.length : Math.ceil(question.answers.length / 2) } as CSSProperties}
                role="group"
                aria-label={question.ask}
                onMouseLeave={() => setPointed({})}
              >
                {question.answers}
              </div>
            </>
          ) : (
            <>
              <h2 ref={title} tabIndex={-1}>
                {cards.length === 1 ? 'One match for you' : `${counted(cards.length, picks.type)} for you`}
              </h2>
              {picks.type === 'Rings' ? (
                <div className="finder-size">
                  <label htmlFor="finder-size">Your ring size</label>
                  <select
                    id="finder-size"
                    className={`fit-select ${state.ringSize ? '' : 'empty'}`}
                    value={state.ringSize?.us ?? ''}
                    onChange={(e) => dispatch({ type: 'setRingSize', size: e.currentTarget.value || null })}
                  >
                    <option value="">Choose size</option>
                    {RING_SIZES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <a className="text-link" {...sizer}>
                    Not sure? Measure it here
                  </a>
                </div>
              ) : (
                <p className="finder-note">Open one to see every side of it.</p>
              )}
              <PieceGrid cards={cards.slice(0, MOST)} chosen={!!picks.metal} />
              {near.length > 0 && (
                <>
                  <h3>You may also like</h3>
                  <PieceGrid cards={near} chosen={!!picks.metal} />
                </>
              )}
            </>
          )}
        </div>

        {step > 0 && (
          <div className="finder-foot">
            {!question ? (
              <>
                <button
                  className="text-link"
                  onClick={() => {
                    setPicks({})
                    go(0)
                  }}
                >
                  Start again
                </button>
                <a
                  className="btn-outline"
                  href={shopLink(inShop, picks.metal)}
                  onClick={(e) => {
                    if (nativeHtml) return
                    e.preventDefault()
                    shopWithFilters(inShop, picks.metal)
                  }}
                >
                  {cards.length > MOST ? `See all ${cards.length} in the shop` : 'See them in the shop'}
                </a>
              </>
            ) : (
              <>
                <button className="text-link finder-back" onClick={() => go(before(step, picks))}>
                  <ArrowIcon dir="left" size={15} /> Back
                </button>
                <button className="text-link" onClick={skip}>
                  <span className="finder-unsure">Not sure? </span>Skip this
                </button>
                <button className="btn-outline" aria-live="polite" onClick={() => go(FOUND)}>
                  {cards.length === 1 ? 'Show the match' : `Show all ${cards.length}`}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

const PieceGrid = ({ cards, chosen }: { cards: Card[]; chosen: boolean }) => (
  <div className="product-grid">
    {cards.map((c) => (
      <ProductCard key={c.key} product={c.product} options={c.options} chosen={chosen} sizes="(max-width: 345px) 92vw, (max-width: 700px) 47vw, 260px" />
    ))}
  </div>
)
