import { useRef, useState } from 'react'
import { METAL_DOTS, canBuy, hasPurities, metalLabel, puritiesIn, seenIn, type Metal, type Product, type Variant } from '../data/products'
import { useStore } from '../store'

/** Pieces in the same metal(s) share a swatch. */
const metalKey = (p: Product): string => p.metals.join(' & ')

/** The swatch colour: one metal, or a split dot for two-tone pieces. */
const swatch = (p: Product): string => {
  const [a, b] = p.metals.map((m) => METAL_DOTS[m])
  if (!a) return 'var(--silver)'
  return b ? `linear-gradient(135deg, ${a} 50%, ${b} 50%)` : a
}

const caratText = (c: number | undefined): string => (c === undefined ? '—' : c.toFixed(2))

/**
 * Which of a design's options is on show where it can be changed on the page itself: `first`
 * until one is picked there. A new metal for the whole shop (MetalSwitch) goes for this piece
 * too; the carat weight picked stays.
 */
export function usePicked(first: Product, options: Product[]): { product: Product; picked: boolean; pick: (p: Product) => void } {
  const { metal } = useStore().state
  const [own, setOwn] = useState<{ id: string; under: Metal | null } | null>(null)
  const found = own ? options.find((o) => o.id === own.id) : undefined
  const picked = !!found && own!.under === metal
  return {
    product: !found ? first : picked ? found : seenIn(found, metal),
    picked,
    pick: (p) => setOwn({ id: p.id, under: metal }),
  }
}

/**
 * Which of the piece's own facts the picker already says, so the details needn't: its
 * metal, its carat weight, both or none.
 */
export function pickerShows(options: Product[], current: Product): { metal: boolean; carat: boolean } {
  const golds = options.filter(hasPurities)
  const colours = new Set((golds.length ? golds : options).map(metalKey)).size
  const metal = colours > 1 || (golds.length > 0 && !hasPurities(current))
  const carat = options.filter((o) => metalKey(o) === metalKey(current)).length > 1
  return { metal, carat }
}

/**
 * The sizes and metals of one design (see curation.ts): a swatch per metal, then
 * the carat weights it comes in in the chosen metal. Picking a metal keeps the
 * carat weight as close as that metal allows. Shows nothing for a single piece.
 * Every carat weight is always on show as its own framed button (on touch screens
 * a finger-sized one), so no size is hidden away in a menu. In the piece's window
 * each row's label also names the current choice ("Metal 14K White Gold").
 *
 * For golds that come in several purities, the window asks in two steps: first the
 * metal, in words (Silver, 10K, 14K, 18K), then the gold's colour, as swatches. Silver
 * comes in one colour only: there that row says which metal its photos show, and stays
 * the same height, so nothing under it moves.
 */
export default function OptionPicker({
  options,
  current,
  purity,
  onPick,
  layout = 'card',
}: {
  options: Product[]
  current: Product
  /** The purity chosen, for a gold that comes in several. */
  purity?: Variant
  /** A piece was picked, or (for a gold) a purity of it. */
  onPick: (p: Product, purity?: string) => void
  /** 'card': one compact line under a card's name; 'panel': labelled rows in the piece's window. */
  layout?: 'card' | 'panel'
}) {
  /** The gold shown last, to go back to from silver. */
  const lastGold = useRef<string | undefined>(undefined)
  if (hasPurities(current)) lastGold.current = metalKey(current)

  const panel = layout === 'panel'
  const inWords = panel && options.some(hasPurities)
  if (options.length < 2 && !inWords) return null
  const metals = options.filter((o, i) => options.findIndex((x) => metalKey(x) === metalKey(o)) === i)
  const sameMetal = options.filter((o) => metalKey(o) === metalKey(current))
  const showCarats = sameMetal.length > 1
  const distance = (o: Product) => Math.abs((o.carat ?? 0) - (current.carat ?? 0))
  const nearest = (list: Product[]) => list.reduce((best, o) => (distance(o) < distance(best) ? o : best))
  const inMetalOf = (m: Product) => nearest(options.filter((o) => metalKey(o) === metalKey(m)))

  const golds = metals.filter(hasPurities)
  // The gold the purities belong to: this one, or, from silver, the one looked at before it.
  const gold = !golds.length || hasPurities(current) ? current : inMetalOf(golds.find((m) => metalKey(m) === lastGold.current) ?? golds[0])
  const swatches = !inWords ? metals : hasPurities(current) ? golds : [current]
  const showColours = (inWords ? golds : metals).length > 1

  return (
    <div className={`opts opts-${layout}`}>
      {inWords && (
        <div className="opt-row words" role="group" aria-label="Metal">
          <span className="opt-label">
            Metal <span className="opt-current">{purity ? `${purity.label} Gold` : metalLabel(current)}</span>
          </span>
          <span className="opt-list">
            {metals.filter((m) => !hasPurities(m)).map((m) => {
              const on = metalKey(m) === metalKey(current)
              return (
                <button
                  key={metalKey(m)}
                  className={`opt-chip ${on ? 'on' : ''}`}
                  aria-pressed={on}
                  aria-label={metalLabel(m)}
                  onClick={() => !on && onPick(inMetalOf(m))}
                >
                  {metalKey(m)}
                </button>
              )
            })}
            {puritiesIn([gold]).map((label) => {
              const on = purity?.label === label
              const v = gold.variants!.find((x) => x.label === label)!
              return (
                <button
                  key={label}
                  className={`opt-chip ${on ? 'on' : ''}`}
                  aria-pressed={on}
                  aria-label={`${label} gold`}
                  disabled={gold.price > 0 && !canBuy(gold, v)}
                  onClick={() => !on && onPick(gold, label)}
                >
                  {label}
                </button>
              )
            })}
          </span>
        </div>
      )}
      {showColours && (
        <div className="opt-row metal" role="group" aria-label={inWords ? 'Colour' : 'Metal'}>
          {panel && (
            <span className="opt-label">
              <span className="opt-name">{inWords ? 'Colour' : 'Metal'}</span>{' '}
              <span className="opt-current">{inWords ? metalKey(current) : metalLabel(current)}</span>
            </span>
          )}
          <span className="opt-list">
            {panel && current.shownIn && <span className="opt-note">Photos show {current.shownIn.toLowerCase()}</span>}
            {(panel && current.shownIn ? [] : swatches).map((m) => {
              const on = metalKey(m) === metalKey(current)
              return (
                <button
                  key={metalKey(m)}
                  className={`opt-swatch ${on ? 'on' : ''}`}
                  aria-pressed={on}
                  aria-label={metalLabel(m) ?? metalKey(m)}
                  title={metalLabel(m)}
                  onClick={() => !on && onPick(inMetalOf(m))}
                >
                  <span style={{ background: swatch(m) }} />
                </button>
              )
            })}
          </span>
        </div>
      )}
      {showCarats && (
        <div className="opt-row carats" role="group" aria-label="Total carat weight">
          {panel && (
            <span className="opt-label">
              Total carat weight <span className="opt-current">{caratText(current.carat)} ct</span>
            </span>
          )}
          <span className="opt-list">
            {sameMetal.map((o) => {
              const on = o.id === current.id
              return (
                <button
                  key={o.id}
                  className={`opt-chip ${on ? 'on' : ''}`}
                  aria-pressed={on}
                  aria-label={`${caratText(o.carat)} carats`}
                  onClick={() => !on && onPick(o)}
                >
                  {caratText(o.carat)}
                </button>
              )
            })}
            {!panel && <span className="opt-unit">ct</span>}
          </span>
        </div>
      )}
    </div>
  )
}
