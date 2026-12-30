import {
  CARAT_BUCKETS,
  METALS,
  METAL_DOTS,
  SHAPES,
  STYLES,
  TYPES,
  countCards,
  countFor,
  hasPriceRange,
  piecesIn,
  styleLabel,
} from '../data/products'
import { useStore } from '../store'
import DiamondIcon from './DiamondIcon'
import { CheckIcon } from './Icons'
import PriceSlider from './PriceSlider'

function CheckRow({
  label,
  count,
  active,
  onClick,
}: {
  label: string
  count: number
  active: boolean
  onClick: () => void
}) {
  return (
    <button className={`check-row ${active ? 'active' : ''}`} onClick={onClick} aria-pressed={active}>
      <span className={`checkbox ${active ? 'on' : ''}`}>{active && <CheckIcon />}</span>
      <span className="check-label">{label}</span>
      <span className="check-count">{count}</span>
    </button>
  )
}

export default function FilterRail({ open = false }: { open?: boolean }) {
  const { state, dispatch } = useStore()
  const { filters: f, metal } = state

  return (
    <aside className={`rail ${open ? 'open' : ''}`} aria-label="Filters">
      <div className="rail-head">
        <span>FILTER</span>
      </div>

      {/* Each filter appears only when the catalogue has something to filter by. */}
      {TYPES.length > 0 && (
        <section className="rail-sec">
          <h4 className="rail-title">CATEGORY</h4>
          {TYPES.map((t) => (
            <CheckRow
              key={t}
              label={t}
              count={countFor(f, metal, 'types', t)}
              active={f.types.includes(t)}
              onClick={() => dispatch({ type: 'toggleFilter', kind: 'types', value: t })}
            />
          ))}
        </section>
      )}

      {SHAPES.length > 0 && (
        <section className="rail-sec">
          <h4 className="rail-title">STONE SHAPE</h4>
          <div className="shape-grid">
            {SHAPES.map((sh) => (
              <button
                key={sh}
                className={`shape-tile ${f.shapes.includes(sh) ? 'active' : ''}`}
                onClick={() => dispatch({ type: 'toggleFilter', kind: 'shapes', value: sh })}
                aria-pressed={f.shapes.includes(sh)}
              >
                <DiamondIcon shape={sh} size={50} />
                <span>{sh}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {METALS.length > 0 && (
        <section className="rail-sec">
          <h4 className="rail-title">METAL</h4>
          {/* The same choice as above the pieces (MetalSwitch): one metal at a time. */}
          {METALS.map((m) => (
            <button
              key={m}
              className={`check-row ${m === metal ? 'active' : ''}`}
              onClick={() => dispatch({ type: 'setMetal', metal: m === metal ? null : m })}
              aria-pressed={m === metal}
            >
              <span className="metal-dot" style={{ background: METAL_DOTS[m] }} />
              <span className="check-label">{m}</span>
              <span className="check-count">{countCards(piecesIn(f, m))}</span>
            </button>
          ))}
        </section>
      )}

      {CARAT_BUCKETS.length > 0 && (
        <section className="rail-sec">
          <h4 className="rail-title">CARAT WEIGHT</h4>
          {CARAT_BUCKETS.map((b) => (
            <CheckRow
              key={b.value}
              label={b.label}
              count={countFor(f, metal, 'carats', b.value)}
              active={f.carats.includes(b.value)}
              onClick={() => dispatch({ type: 'toggleFilter', kind: 'carats', value: b.value })}
            />
          ))}
        </section>
      )}

      {hasPriceRange() && (
        <section className="rail-sec">
          <h4 className="rail-title">PRICE</h4>
          <PriceSlider label="Maximum price" />
        </section>
      )}

      {STYLES.length > 0 && (
        <section className="rail-sec">
          <h4 className="rail-title">STYLE</h4>
          <div className="chip-wrap">
            {STYLES.map((st) => (
              <button
                key={st}
                className={`chip ${f.styles.includes(st) ? 'active' : ''}`}
                onClick={() => dispatch({ type: 'toggleFilter', kind: 'styles', value: st })}
                aria-pressed={f.styles.includes(st)}
              >
                {styleLabel(st)}
              </button>
            ))}
          </div>
        </section>
      )}
    </aside>
  )
}
