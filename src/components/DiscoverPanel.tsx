import {
  METALS,
  METAL_DOTS,
  SHAPES,
  STYLES,
  countCards,
  countFor,
  hasPriceRange,
  piecesIn,
  styleLabel,
} from '../data/products'
import { useStore } from '../store'
import DiamondIcon from './DiamondIcon'
import PriceSlider from './PriceSlider'

export default function DiscoverPanel() {
  const { state, dispatch } = useStore()
  const { filters: f, metal } = state
  const priced = hasPriceRange()

  return (
    <div className="discover rise">
      {SHAPES.length > 0 && (
        <div className="discover-sec">
          <h4 className="rail-title">STONE SHAPE</h4>
          <div className="discover-shapes" style={{ '--shapes': SHAPES.length } as React.CSSProperties}>
            {SHAPES.map((sh) => (
              <button
                key={sh}
                className={`shape-tile big ${f.shapes.includes(sh) ? 'active' : ''}`}
                onClick={() => dispatch({ type: 'toggleFilter', kind: 'shapes', value: sh })}
                aria-pressed={f.shapes.includes(sh)}
              >
                <DiamondIcon shape={sh} size={62} />
                <span>{sh}</span>
                <span className="tile-count">{countFor(f, metal, 'shapes', sh)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {(METALS.length > 0 || priced) && (
        <div className="discover-row">
          {METALS.length > 0 && (
            <div className="discover-sec grow">
              <h4 className="rail-title">METAL</h4>
              <div className="metal-tiles">
                {METALS.map((m) => (
                  <button
                    key={m}
                    className={`metal-tile ${m === metal ? 'active' : ''}`}
                    onClick={() => dispatch({ type: 'setMetal', metal: m === metal ? null : m })}
                    aria-pressed={m === metal}
                  >
                    <span className="metal-dot" style={{ background: METAL_DOTS[m] }} />
                    {m}
                    <span className="tile-count">{countCards(piecesIn(f, m))}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {priced && (
            <div className="discover-sec budget">
              <h4 className="rail-title">BUDGET</h4>
              <PriceSlider label="Maximum budget" />
            </div>
          )}
        </div>
      )}
      {STYLES.length > 0 && (
        <div className="discover-sec">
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
        </div>
      )}
    </div>
  )
}
