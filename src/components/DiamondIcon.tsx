import type { Shape } from '../data/products'
import { asset } from '../shopifyAssets'

/**
 * A picture of a loose white diamond in each cut, seen from above. All twelve
 * come from one image (public/img/cuts.webp, a 4 × 3 grid of 208px squares in
 * the order below), so the shop loads a single small file for every shape
 * picker. The stones are on white; the styles blend that white away, so they sit
 * on any light background (.diamond-icon in global.css).
 *
 * Ten of them are cut out of the picture of shapes the shop chose (28 Dec 2026), each
 * lying or standing as it does there. That picture has no baguette: it is made from
 * its emerald cut. The hexagon, which no piece on show has, is still the older render.
 */
const ORDER: Shape[] = [
  'Round', 'Oval', 'Emerald', 'Princess',
  'Pear', 'Marquise', 'Cushion', 'Asscher',
  'Radiant', 'Hexagon', 'Baguette', 'Heart',
]
const COLS = 4
const ROWS = 3

/** Fetches that image ahead of a question about the stones, so that they are there with it. */
export const fetchStones = () => {
  new Image().src = asset('/img/cuts.webp')
}

export default function DiamondIcon({ shape, size = 46 }: { shape: Shape; size?: number }) {
  const i = Math.max(0, ORDER.indexOf(shape))
  const col = i % COLS
  const row = Math.floor(i / COLS)
  return (
    <span
      className="diamond-icon"
      aria-hidden
      style={{
        '--gem': `${size}px`,
        backgroundImage: `url("${asset('/img/cuts.webp')}")`,
        backgroundSize: `${COLS * 100}% ${ROWS * 100}%`,
        backgroundPosition: `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`,
      } as React.CSSProperties}
    />
  )
}
