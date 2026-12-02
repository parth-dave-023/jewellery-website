import type { CSSProperties } from 'react'
import type { Shape } from '../data/products'

/** Outline shapes drawn with CSS borders (small enough that facets would be noise). */
const SHAPE_STYLES: Partial<Record<Shape, CSSProperties>> = {
  Round: { width: 16, height: 16, borderRadius: '50%' },
  Oval: { width: 11, height: 16, borderRadius: '50%' },
  Emerald: { width: 11, height: 16, borderRadius: 2 },
  Princess: { width: 15, height: 15, borderRadius: 2 },
  Pear: { width: 14, height: 14, borderRadius: '50% 50% 50% 2px', transform: 'rotate(45deg)' },
  Marquise: { width: 9, height: 16, borderRadius: '50%' },
  Cushion: { width: 15, height: 15, borderRadius: 6 },
  Asscher: { width: 15, height: 15, borderRadius: 3 },
  Radiant: { width: 13, height: 16, borderRadius: 3 },
  Baguette: { width: 7, height: 16, borderRadius: 1 },
}

/** Shapes a border can't draw, as tiny SVG outlines. */
const SHAPE_PATHS: Partial<Record<Shape, string>> = {
  Hexagon: 'M8 1.2l6 3.4v6.8L8 14.8 2 11.4V4.6L8 1.2Z',
  Heart: 'M8 14C4.5 11.2 1.5 8.8 1.5 5.6 1.5 3.5 3 1.9 5 1.9c1.3 0 2.3.7 3 1.8.7-1.1 1.7-1.8 3-1.8 2 0 3.5 1.6 3.5 3.7 0 3.2-3 5.6-6.5 8.4Z',
}

export default function ShapeGlyph({ shape, scale = 1 }: { shape: Shape; scale?: number }) {
  const path = SHAPE_PATHS[shape]
  if (path) {
    const size = 16 * scale
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden focusable="false" style={{ flex: 'none' }}>
        <path d={path} fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" />
      </svg>
    )
  }
  const s = SHAPE_STYLES[shape] ?? SHAPE_STYLES.Round!
  return (
    <span
      aria-hidden
      style={{
        display: 'inline-block',
        border: '1.4px solid currentColor',
        boxSizing: 'border-box',
        flex: 'none',
        ...s,
        width: `calc(${typeof s.width === 'number' ? s.width : 16}px * ${scale})`,
        height: `calc(${typeof s.height === 'number' ? s.height : 16}px * ${scale})`,
      }}
    />
  )
}
