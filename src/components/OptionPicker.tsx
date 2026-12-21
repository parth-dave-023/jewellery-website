import { METAL_DOTS, canHover, metalLabel, type Product } from '../data/products'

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
 * The sizes and metals of one design (see curation.ts): a swatch per metal, then
 * the carat weights it comes in in the chosen metal. Picking a metal keeps the
 * carat weight as close as that metal allows. Shows nothing for a single piece.
 * On a card on a touch screen the carat weights are one dropdown, which stays a
 * single full-size tap target instead of a row of small buttons.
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
        <div className="opt-row" role="group" aria-label="Metal">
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
      {showCarats && !panel && !canHover && (
        <label className="opt-row">
          <span className="sr-only">Total carat weight</span>
          <select
            className="opt-select"
            value={current.id}
            onChange={(e) => {
              const next = sameMetal.find((o) => o.id === e.currentTarget.value)
              if (next) onPick(next)
            }}
          >
            {sameMetal.map((o) => (
              <option key={o.id} value={o.id}>
                {caratText(o.carat)} ct
              </option>
            ))}
          </select>
        </label>
      )}
      {showCarats && (panel || canHover) && (
        <div className="opt-row" role="group" aria-label="Total carat weight">
          {panel && <span className="opt-label">Total carat weight</span>}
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
                  {panel && ' ct'}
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
