import { METAL_DOTS, metalLabel, type Product } from '../data/products'

/** Pieces in the same metal(s) share a swatch. */
const metalKey = (p: Product): string => p.metals.join(' & ')

/** The swatch colour: one metal, or a split dot for two-tone pieces. */
const swatch = (p: Product): string => {
  const [a, b] = p.metals.map((m) => METAL_DOTS[m])
  if (!a) return 'var(--silver)'
  return b ? `linear-gradient(135deg, ${a} 50%, ${b} 50%)` : a
}

const caratText = (c: number | undefined): string => (c === undefined ? '—' : c.toFixed(2))

/** Which choices the picker shows for this piece: a metal row, a carat row, both or none. */
export function pickerShows(options: Product[], current: Product): { metal: boolean; carat: boolean } {
  if (options.length < 2) return { metal: false, carat: false }
  const metal = new Set(options.map(metalKey)).size > 1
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
 */
export default function OptionPicker({
  options,
  current,
  onPick,
  layout = 'card',
}: {
  options: Product[]
  current: Product
  onPick: (p: Product) => void
  /** 'card': one compact line under a card's name; 'panel': labelled rows in the piece's window. */
  layout?: 'card' | 'panel'
}) {
  if (options.length < 2) return null
  const metals = options.filter((o, i) => options.findIndex((x) => metalKey(x) === metalKey(o)) === i)
  const sameMetal = options.filter((o) => metalKey(o) === metalKey(current))
  const showCarats = sameMetal.length > 1
  const distance = (o: Product) => Math.abs((o.carat ?? 0) - (current.carat ?? 0))
  const pickMetal = (m: Product) => {
    const inMetal = options.filter((o) => metalKey(o) === metalKey(m))
    onPick(inMetal.reduce((best, o) => (distance(o) < distance(best) ? o : best)))
  }
  const panel = layout === 'panel'

  return (
    <div className={`opts opts-${layout}`}>
      {metals.length > 1 && (
        <div className="opt-row metal" role="group" aria-label="Metal">
          {panel && (
            <span className="opt-label">
              Metal <span className="opt-current">{metalLabel(current)}</span>
            </span>
          )}
          <span className="opt-list">
            {metals.map((m) => {
              const on = metalKey(m) === metalKey(current)
              return (
                <button
                  key={metalKey(m)}
                  className={`opt-swatch ${on ? 'on' : ''}`}
                  aria-pressed={on}
                  aria-label={metalLabel(m) ?? metalKey(m)}
                  title={metalLabel(m)}
                  onClick={() => !on && pickMetal(m)}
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
