import type { Shape } from '../data/products'
import { asset } from '../shopifyAssets'

/**
 * A picture of a loose white diamond in each cut, seen from above. All twelve
 * come from one image (public/img/cuts.webp, a 4 × 3 grid of 128px squares in
 * the order below), so the shop loads a single small file for every shape
 * picker. The pictures are computer renders of each cut's real facet layout,
 * lit like a studio photo; they are not photos of the shop's own stones.
 */
const ORDER: Shape[] = [
  'Round', 'Oval', 'Emerald', 'Princess',
  'Pear', 'Marquise', 'Cushion', 'Asscher',
  'Radiant', 'Hexagon', 'Baguette', 'Heart',
]
const COLS = 4
const ROWS = 3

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
