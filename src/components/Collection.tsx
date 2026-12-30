import { useState } from 'react'
import { KINDS } from '../data/finder'
import { CARAT_BUCKETS, HAS_CARATS, HAS_PRICES, PRICE_CAP, PRODUCTS, SINGULAR, namesMetal, priceRangeLabel, styleLabel, type Card, type ProductType, type SortKey } from '../data/products'
import { catalogState } from '../shopify'
import { useStore } from '../store'
import FilterRail from './FilterRail'
import DiscoverPanel from './DiscoverPanel'
import ProductCard from './ProductCard'
import { useFinderLink } from './Finder'
import { CloseIcon } from './Icons'
import MetalSwitch from './MetalSwitch'

function ActiveChips() {
  const { state, dispatch, activeChipCount } = useStore()
  const f = state.filters
  if (activeChipCount === 0) return null

  const caratLabel = (v: string) => CARAT_BUCKETS.find((b) => b.value === v)?.label ?? v
  const chips: { label: string; onRemove: () => void }[] = [
    ...(f.query ? [{ label: `“${f.query}”`, onRemove: () => dispatch({ type: 'setFilters', filters: { ...f, query: '' } }) }] : []),
    ...f.types.map((v) => ({ label: v, onRemove: () => dispatch({ type: 'toggleFilter', kind: 'types' as const, value: v }) })),
    ...f.shapes.map((v) => ({ label: v, onRemove: () => dispatch({ type: 'toggleFilter', kind: 'shapes' as const, value: v }) })),
    ...f.carats.map((v) => ({ label: caratLabel(v), onRemove: () => dispatch({ type: 'toggleFilter', kind: 'carats' as const, value: v }) })),
    ...f.styles.map((v) => ({ label: styleLabel(v), onRemove: () => dispatch({ type: 'toggleFilter', kind: 'styles' as const, value: v }) })),
  ]
  if (f.priceMin > 0 || f.priceMax < PRICE_CAP) {
    chips.push({ label: priceRangeLabel(f.priceMin, f.priceMax), onRemove: () => dispatch({ type: 'setPrice', value: PRICE_CAP }) })
  }

  return (
    <div className="active-chips">
      {chips.map((c) => (
        <button key={c.label} className="chip active removable" onClick={c.onRemove}>
          {c.label} <CloseIcon size={10} strokeWidth={2} />
        </button>
      ))}
      <button className="text-link" onClick={() => dispatch({ type: 'clearFilters' })}>
        Clear all
      </button>
    </div>
  )
}

/**
 * In the curated order the pieces come category by category, and each category
 * starts on a row of its own under its name, so a row never mixes, say, a
 * necklace with a ring. A sort by price or carat is one continuous grid instead:
 * there the shopper asked for that order across everything.
 */
const bySection = (cards: Card[]): { name: string; cards: Card[] }[] => {
  const sections: { name: string; cards: Card[] }[] = []
  for (const c of cards) {
    const name = c.product.type ?? 'More pieces'
    const last = sections[sections.length - 1]
    if (last?.name === name) last.cards.push(c)
    else sections.push({ name, cards: [c] })
  }
  return sections
}

/* A big catalogue opens a little at a time, so the page is as easy to scroll through
   as it was with forty pieces. */
/** Up to this many cards, everything is shown at once. */
const SHOW_ALL = 48
/** Beyond that, the cards each category opens with while several are on the page… */
const PER_CATEGORY = 12
/** …and the cards one long list opens with, and adds with every "Show more". */
const STEP = 24

const reload = () => window.location.reload()

/** Beside each kind of piece: a few questions that narrow it down. */
function HelpChoose({ type }: { type: ProductType }) {
  const link = useFinderLink(type)
  if (!KINDS.includes(type)) return null
  return (
    <a className="text-link help-choose" {...link}>
      Help me choose {type === 'Earrings' ? 'earrings' : `a ${SINGULAR[type].toLowerCase()}`}&nbsp;→
    </a>
  )
}

function Grid({ cards }: { cards: Card[] }) {
  const { query } = useStore().state.filters
  return (
    <div className="product-grid">
      {cards.map((c) => (
        <ProductCard key={c.key} product={c.product} options={c.options} chosen={namesMetal(query, c.product)} />
      ))}
    </div>
  )
}

export default function Collection() {
  const { state, dispatch, cards, activeChipCount, shopWithFilters } = useStore()
  const [railOpen, setRailOpen] = useState(false)
  const isRail = state.browseMode === 'rail'
  const sections = state.sort === 'featured' ? bySection(cards) : []
  const big = cards.length > SHOW_ALL
  // How far this list has been opened; a different filter or sort starts from the top again.
  const list = JSON.stringify([state.filters, state.sort])
  const [opened, setOpened] = useState({ list, count: STEP })
  const count = !big ? cards.length : opened.list === list ? opened.count : STEP
  const { types } = state.filters

  const grid = (
    <>
      <div className="toolbar">
        <span className="result-count">
          {cards.length} {cards.length === 1 ? 'piece' : 'pieces'}
        </span>
        {types.length === 1 && <HelpChoose type={types[0]} />}
        {(HAS_PRICES || HAS_CARATS) && (
          <label className="sort">
            <span>SORT BY</span>
            <select aria-label="Sort by" value={state.sort} onChange={(e) => dispatch({ type: 'setSort', sort: e.target.value as SortKey })}>
              <option value="featured">Featured</option>
              {HAS_PRICES && <option value="price-asc">Price: low to high</option>}
              {HAS_PRICES && <option value="price-desc">Price: high to low</option>}
              {HAS_CARATS && <option value="carat-desc">Carat weight: high to low</option>}
            </select>
          </label>
        )}
      </div>
      {catalogState === 'part' && (
        <p className="load-note">
          Some pieces didn’t load.{' '}
          <button className="text-link" onClick={reload}>
            Try again
          </button>
        </p>
      )}
      {cards.length === 0 ? null : sections.length > 1 ? (
        sections.map((sec) => {
          const type = sec.cards[0].product.type
          // Never a "See all" just for the last two or three.
          const more = big && type && sec.cards.length > PER_CATEGORY + 3
          return (
            <section key={sec.name} className="grid-section" aria-label={sec.name}>
              <h3 className="grid-section-title">
                {sec.name}
                <span className="grid-section-count">{sec.cards.length}</span>
                {type && <HelpChoose type={type} />}
              </h3>
              <Grid cards={more ? sec.cards.slice(0, PER_CATEGORY) : sec.cards} />
              {more && (
                <div className="grid-more">
                  <button className="btn-outline" onClick={() => shopWithFilters({ ...state.filters, types: [type] })}>
                    See all {sec.cards.length} {sec.name.toLowerCase()}
                  </button>
                </div>
              )}
            </section>
          )
        })
      ) : (
        <>
          <Grid cards={cards.slice(0, count)} />
          {count < cards.length && (
            <div className="grid-more">
              <span className="grid-more-count">
                {count} of {cards.length} shown
              </span>
              <button className="btn-outline" onClick={() => setOpened({ list, count: count + STEP })}>
                Show more
              </button>
            </div>
          )}
        </>
      )}
      {cards.length === 0 && (
        <div className="empty-panel">
          <p>No pieces match those filters</p>
          <button className="btn-outline" onClick={() => dispatch({ type: 'clearFilters' })}>
            Clear filters
          </button>
        </div>
      )}
    </>
  )

  // Nothing published in Shopify yet: say so plainly instead of showing empty filters.
  if (PRODUCTS.length === 0) {
    return (
      <section id="shop" className="collection container">
        <div className="collection-head">
          <div>
            <span className="eyebrow">THE COLLECTION</span>
            <h2>All our pieces</h2>
          </div>
        </div>
        {catalogState === 'none' ? (
          <div className="empty-panel">
            <p>We couldn’t load the pieces just now. Please check your connection.</p>
            <button className="btn-outline" onClick={reload}>
              Try again
            </button>
          </div>
        ) : (
          <div className="empty-panel">
            <p>The collection is being updated — please check back shortly.</p>
          </div>
        )}
      </section>
    )
  }

  return (
    <section id="shop" className="collection container">
      <div className="collection-head">
        <div>
          <span className="eyebrow">THE COLLECTION</span>
          <h2>All our pieces</h2>
          <MetalSwitch />
        </div>
        <div className="seg" role="tablist" aria-label="How to narrow them down">
          <button
            role="tab"
            aria-selected={isRail}
            className={isRail ? 'on' : ''}
            onClick={() => dispatch({ type: 'setBrowse', mode: 'rail' })}
          >
            ALL FILTERS
          </button>
          <button
            role="tab"
            aria-selected={!isRail}
            className={!isRail ? 'on' : ''}
            onClick={() => dispatch({ type: 'setBrowse', mode: 'discover' })}
          >
            STONE SHAPES
          </button>
        </div>
      </div>
      <ActiveChips />
      {isRail ? (
        <div className="shop-grid">
          <div className="shop-side">
            <button className="filters-toggle btn-outline" onClick={() => setRailOpen((o) => !o)}>
              {railOpen ? 'Hide filters' : `Show filters${activeChipCount ? ` (${activeChipCount})` : ''}`}
            </button>
            <FilterRail open={railOpen} />
          </div>
          <div>{grid}</div>
        </div>
      ) : (
        <div>
          <DiscoverPanel />
          {grid}
        </div>
      )}
    </section>
  )
}
