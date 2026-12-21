import { useMemo, type ReactElement } from 'react'
import type { Shape } from '../data/products'

/**
 * A small picture of a diamond in each cut. Every shape is filled with the same
 * white-diamond pattern — a ring of light and shadowed facets with a soft highlight
 * from the top left — then drawn over with its own table and facet lines, so all
 * twelve read as the same stone cut twelve ways. The outline takes currentColor, so
 * hover and selected states can darken it.
 */

interface PartProps {
  fill?: string
  fillOpacity?: number
  stroke?: string
  strokeWidth?: number
  strokeLinejoin?: 'round'
}

type Part = (props: PartProps) => ReactElement

interface Cut {
  /** The stone's silhouette. */
  outline: Part
  /** The flat top facet. */
  table: Part
  /** The lines between the other facets. */
  facets: string
}

const CUTS: Record<Shape, Cut> = {
  Round: {
    outline: (p) => <circle cx="24" cy="24" r="18" {...p} />,
    table: (p) => <circle cx="24" cy="24" r="10.5" {...p} />,
    facets: 'M24 6v7.5M42 24h-7.5M24 42v-7.5M6 24h7.5M11.3 11.3l5.3 5.3M36.7 11.3l-5.3 5.3M36.7 36.7l-5.3-5.3M11.3 36.7l5.3-5.3',
  },
  Oval: {
    outline: (p) => <ellipse cx="24" cy="24" rx="12.5" ry="18" {...p} />,
    table: (p) => <ellipse cx="24" cy="24" rx="7" ry="10.5" {...p} />,
    facets: 'M24 6v7.5M24 42v-7.5M11.5 24h5.5M31 24h5.5M15.2 11.6l4.2 4.2M32.8 11.6l-4.2 4.2M15.2 36.4l4.2-4.2M32.8 36.4l-4.2-4.2',
  },
  Pear: {
    outline: (p) => <path d="M24 5c6 7 13 12 13 21a13 13 0 0 1-26 0C11 17 18 12 24 5Z" {...p} />,
    table: (p) => <path d="M24 15c3 4 7 6 7 11a7 7 0 0 1-14 0c0-5 4-7 7-11Z" {...p} />,
    facets: 'M24 5v10M17 26h-6M31 26h6M24 40v-6M14.8 34.8l4.4-3.6M33.2 34.8l-4.4-3.6',
  },
  Marquise: {
    outline: (p) => <path d="M24 5c8 6 12 13 12 19s-4 13-12 19c-8-6-12-13-12-19s4-13 12-19Z" {...p} />,
    table: (p) => <ellipse cx="24" cy="24" rx="6" ry="12" {...p} />,
    facets: 'M24 5v7M24 43v-7M12 24h6M36 24h-6M16.5 13.5l3.5 3.5M31.5 13.5L28 17M16.5 34.5l3.5-3.5M31.5 34.5L28 31',
  },
  Emerald: {
    outline: (p) => <path d="M17 6h14l5 5v26l-5 5H17l-5-5V11l5-5Z" {...p} />,
    table: (p) => <rect x="18" y="13" width="12" height="22" {...p} />,
    facets: 'M12 11l6 2M36 11l-6 2M12 37l6-2M36 37l-6-2M17 6l1 7M31 6l-1 7M17 42l1-7M31 42l-1-7',
  },
  Asscher: {
    outline: (p) => <path d="M15 6h18l9 9v18l-9 9H15l-9-9V15l9-9Z" {...p} />,
    table: (p) => <rect x="17" y="17" width="14" height="14" {...p} />,
    facets: 'M6 15l11 2M42 15l-11 2M6 33l11-2M42 33l-11-2M15 6l2 11M33 6l-2 11M15 42l2-11M33 42l-2-11',
  },
  Princess: {
    outline: (p) => <rect x="7" y="7" width="34" height="34" rx="2" {...p} />,
    table: (p) => <rect x="16.5" y="16.5" width="15" height="15" {...p} />,
    facets: 'M7 7l9.5 9.5M41 7l-9.5 9.5M41 41l-9.5-9.5M7 41l9.5-9.5M24 7v9.5M24 41v-9.5M7 24h9.5M41 24h-9.5',
  },
  Cushion: {
    outline: (p) => <rect x="6" y="6" width="36" height="36" rx="12" {...p} />,
    table: (p) => <rect x="15" y="15" width="18" height="18" rx="5" {...p} />,
    facets: 'M9 9l6 6M39 9l-6 6M39 39l-6-6M9 39l6-6M24 6v9M24 42v-9M6 24h9M42 24h-9',
  },
  Radiant: {
    outline: (p) => <path d="M14 7h20l7 7v20l-7 7H14l-7-7V14l7-7Z" {...p} />,
    table: (p) => <rect x="16" y="16" width="16" height="16" rx="2" {...p} />,
    facets: 'M7 14l9 2M41 14l-9 2M7 34l9-2M41 34l-9-2M14 7l2 9M34 7l-2 9M14 41l2-9M34 41l-2-9',
  },
  Hexagon: {
    outline: (p) => <path d="M24 5l16 9.5v19L24 43 8 33.5v-19L24 5Z" {...p} />,
    table: (p) => <path d="M24 14l8 4.7v9.6L24 33l-8-4.7v-9.6L24 14Z" {...p} />,
    facets: 'M24 5v9M40 14.5l-8 4.2M40 33.5l-8-5.2M24 43v-10M8 33.5l8-5.2M8 14.5l8 4.2',
  },
  Baguette: {
    outline: (p) => <rect x="15" y="5" width="18" height="38" rx="1" {...p} />,
    table: (p) => <rect x="19" y="10" width="10" height="28" {...p} />,
    facets: 'M15 5l4 5M33 5l-4 5M15 43l4-5M33 43l-4-5',
  },
  Heart: {
    outline: (p) => (
      <path
        d="M24 41C14 33 6 26 6 17.5 6 11.7 10.3 7 15.8 7c3.6 0 6.5 2 8.2 5 1.7-3 4.6-5 8.2-5C37.7 7 42 11.7 42 17.5 42 26 34 33 24 41Z"
        {...p}
      />
    ),
    table: (p) => (
      <path
        d="M24 31c-5-4-9-7.5-9-11.5 0-2.8 2-4.9 4.6-4.9 2 0 3.5 1.1 4.4 2.8.9-1.7 2.4-2.8 4.4-2.8 2.6 0 4.6 2.1 4.6 4.9 0 4-4 7.5-9 11.5Z"
        {...p}
      />
    ),
    facets: 'M24 12v5.4M24 41v-10M6.5 17.5H15M41.5 17.5H33M10.5 28.5l6.3-3.8M37.5 28.5l-6.3-3.8',
  },
}

/* The shared diamond pattern: sixteen wedges around the centre, in four tones of
   ice white and steel, like a brilliant's facets catching and losing the light. */
const TONES = ['#f8fbfd', '#a3b6c4', '#dfe8ee', '#8299aa']
const WEDGES = Array.from({ length: 16 }, (_, k) => {
  const at = (i: number) => {
    const a = ((i * 22.5 - 101.25) * Math.PI) / 180
    return `${(24 + 40 * Math.cos(a)).toFixed(2)} ${(24 + 40 * Math.sin(a)).toFixed(2)}`
  }
  return { d: `M24 24L${at(k)}L${at(k + 1)}Z`, fill: TONES[k % TONES.length] }
})

const STEEL = '#6c8293'

let nextId = 0

export default function DiamondIcon({
  shape,
  size = 46,
  detail = size >= 30,
}: {
  shape: Shape
  size?: number
  /** Facet lines; left off when the icon is too small for them to read. */
  detail?: boolean
}) {
  // Each icon names its own clip and light, so copies on the page never share them.
  const id = useMemo(() => `mj-gem-${++nextId}`, [])
  const cut = CUTS[shape]
  const Outline = cut.outline
  const Table = cut.table
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden focusable="false" className="diamond-icon">
      <defs>
        <clipPath id={`${id}-clip`}>
          <Outline />
        </clipPath>
        <radialGradient id={`${id}-light`} cx="0.32" cy="0.26" r="0.75">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.8" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#3d5262" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <g clipPath={`url(#${id}-clip)`}>
        {WEDGES.map((w) => (
          <path key={w.d} d={w.d} fill={w.fill} />
        ))}
        <rect width="48" height="48" fill={`url(#${id}-light)`} />
      </g>
      <Table fill="#ffffff" fillOpacity={0.6} stroke={STEEL} strokeWidth={0.9} strokeLinejoin="round" />
      {detail && <path d={cut.facets} stroke={STEEL} strokeWidth={0.8} strokeLinecap="round" opacity={0.85} />}
      <Outline stroke="currentColor" strokeWidth={detail ? 1.3 : 1.6} strokeLinejoin="round" />
    </svg>
  )
}
