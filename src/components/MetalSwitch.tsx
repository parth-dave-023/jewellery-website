import { EVERY_METAL } from '../data/content'
import { METALS, METAL_DOTS, type Metal } from '../data/products'
import { useStore } from '../store'

/** All of them at once: a dot in the colours of the golds. */
const MIX = `conic-gradient(${METAL_DOTS['Yellow Gold']} 0 33.3%, ${METAL_DOTS['Rose Gold']} 0 66.6%, ${METAL_DOTS['White Gold']} 0)`

/**
 * One press shows every piece on the site in that metal: the cards, the pictures of the
 * categories and styles, the menu, the finder. "All" is the mix the shop starts with (mix.ts).
 * It stands above both lists of pieces, says that every piece comes in all of them, and is
 * remembered in the visitor's browser (`metal` in store.tsx).
 */
export default function MetalSwitch() {
  const { state, dispatch } = useStore()
  if (METALS.length < 2) return null
  const choices: (Metal | null)[] = [null, ...METALS]
  return (
    <div className="metals">
      {EVERY_METAL && (
        <p>
          Every piece comes in {EVERY_METAL}. {state.metal === 'Silver' ? 'In silver, the photos show white gold.' : 'Choose one to see them all in it.'}
        </p>
      )}
      <div className="metals-row" role="group" aria-label="See every piece in">
        {choices.map((m) => {
          const on = m === state.metal
          return (
            <button key={m ?? 'all'} className={on ? 'on' : ''} aria-pressed={on} aria-label={m ?? 'All metals'} onClick={() => dispatch({ type: 'setMetal', metal: m })}>
              <span className="metal-dot" style={{ background: m ? METAL_DOTS[m] : MIX }} />
              <span>
                {m?.replace(' Gold', '') ?? 'All'}
                {m?.endsWith(' Gold') && <span className="metals-gold"> gold</span>}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
