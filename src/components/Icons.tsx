import type { ProductType } from '../data/products'

interface IconProps {
  size?: number
  strokeWidth?: number
}

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
})

export const MenuIcon = ({ size = 19, strokeWidth = 1.4 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth}>
    <path d="M3 7h18M3 12h18M3 17h18" />
  </svg>
)

export const SearchIcon = ({ size = 19, strokeWidth = 1.4 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth}>
    <circle cx="11" cy="11" r="7" />
    <path d="M21 21l-4.35-4.35" />
  </svg>
)

export const AccountIcon = ({ size = 19, strokeWidth = 1.4 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
  </svg>
)

export const HeartIcon = ({ size = 19, strokeWidth = 1.4, filled = false }: IconProps & { filled?: boolean }) => (
  <svg {...base(size)} strokeWidth={strokeWidth} fill={filled ? 'currentColor' : 'none'}>
    <path d="M12 20s-7-4.6-7-9.5A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7-2.5C19 10.4 12 20 12 20z" />
  </svg>
)

export const BagIcon = ({ size = 19, strokeWidth = 1.4 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth}>
    <path d="M6 8h12l-1 13H7L6 8z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
  </svg>
)

export const ChevronIcon = ({ size = 10, strokeWidth = 2 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth}>
    <path d="M4 8.5l8 8 8-8" />
  </svg>
)

/** Where you are: a map pin. */
export const PinIcon = ({ size = 16, strokeWidth = 1.4 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth}>
    <path d="M12 21.5S5 15.8 5 10a7 7 0 0 1 14 0c0 5.8-7 11.5-7 11.5z" />
    <circle cx="12" cy="10" r="2.5" />
  </svg>
)

export const MailIcon = ({ size = 14, strokeWidth = 1.4 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth} aria-hidden="true">
    <rect x="3.5" y="5.5" width="17" height="13" rx="1.5" />
    <path d="M4 7l8 6 8-6" />
  </svg>
)

export const LockIcon = ({ size = 14, strokeWidth = 1.5 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth}>
    <rect x="5" y="11" width="14" height="9" rx="1.5" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
)

export const CloseIcon = ({ size = 18, strokeWidth = 1.4 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth}>
    <path d="M5 5l14 14M19 5L5 19" />
  </svg>
)

export const ArrowIcon = ({ size = 16, strokeWidth = 1.4, dir = 'right' }: IconProps & { dir?: 'left' | 'right' }) => (
  <svg {...base(size)} strokeWidth={strokeWidth} style={dir === 'left' ? { transform: 'rotate(180deg)' } : undefined}>
    <path d="M4 12h16M14 6l6 6-6 6" />
  </svg>
)

export const CheckIcon = ({ size = 10, strokeWidth = 3 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth}>
    <path d="M5 12.5l4.5 4.5L19 7" />
  </svg>
)

/** Message sent: a thin ring and tick, drawn in once (styles: "Contact form" in global.css). */
export const SentIcon = ({ size = 54, strokeWidth = 0.7 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth} className="sent-icon" aria-hidden="true">
    <circle cx="12" cy="12" r="11" pathLength={1} />
    <path d="M7.4 12.4l3.1 3.1 6.1-6.7" pathLength={1} />
  </svg>
)

export const PlusIcon = ({ size = 14, strokeWidth = 1.4 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

/** The kinds of piece, drawn in a fine line: what "Find your piece" asks first. */
export const KindIcon = ({ kind, size = 60, strokeWidth = 1.2 }: IconProps & { kind: ProductType }) => (
  <svg {...base(size)} viewBox="0 0 64 64" strokeWidth={strokeWidth} aria-hidden>
    {kind === 'Rings' ? (
      <path d="M24.5 9h15l6 6.5L32 29.5 18.5 15.5zM18.5 15.5h27M24.5 9l3 6.5 4.5 14 4.5-14 3-6.5M25 29.2a15.5 15.5 0 1 0 14 0M27.5 31.8a12.3 12.3 0 1 0 9 0" />
    ) : kind === 'Earrings' ? (
      <path d="M20 27v-9.5a4 4 0 1 0-4-4M20 27c5 6.5 8 10.7 8 15.5a8 8 0 0 1-16 0c0-4.8 3-9 8-15.5zM44 27v-9.5a4 4 0 1 0-4-4M44 27c5 6.5 8 10.7 8 15.5a8 8 0 0 1-16 0c0-4.8 3-9 8-15.5z" />
    ) : kind === 'Bracelets' ? (
      Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * 2 * Math.PI
        return <circle key={i} cx={(32 + 22 * Math.cos(a)).toFixed(1)} cy={(32 + 16.5 * Math.sin(a)).toFixed(1)} r="3.1" />
      })
    ) : (
      <path d="M9 9c0 20 9.5 32 23 34.5C45.5 41 55 29 55 9M32 43.5v2M32 45.5l5.5 6L32 58.5 26.5 51.5z" />
    )}
  </svg>
)

/** A hand with one finger out: this can be dragged. */
export const HandIcon = ({ size = 40, strokeWidth = 1.1 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth} fill="#fff">
    <path d="M9 13.4V5.2a1.6 1.6 0 0 1 3.2 0v5.6-.7a1.5 1.5 0 0 1 3 0v1.2-.4a1.5 1.5 0 0 1 3 0v1.5a1.35 1.35 0 0 1 2.7 0v2.9c0 3.9-2.6 6.2-6.2 6.2-2.9 0-4.7-1.2-6.1-3.6l-3-4.6a1.45 1.45 0 0 1 2.3-1.7z" />
    <path d="M6.2 5.2H2.4M4 3.4L2.2 5.2 4 7M15 5.2h3.8M17.2 3.4L19 5.2 17.2 7" fill="none" />
  </svg>
)

/** Play a video. */
export const PlayIcon = ({ size = 18, strokeWidth = 1.3 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth}>
    <path d="M7 4.6v14.8L19.4 12z" />
  </svg>
)

/** Turn it: a ring lying flat, with the way round marked on it. */
export const TurnIcon = ({ size = 18, strokeWidth = 1.3 }: IconProps) => (
  <svg {...base(size)} strokeWidth={strokeWidth}>
    <path d="M8.2 17.1C4.7 16.4 2.2 14.9 2.2 12.9c0-2.7 4.4-4.9 9.8-4.9s9.8 2.2 9.8 4.9c0 2.3-3.2 4.2-7.5 4.7" />
    <path d="M17 14.6l-2.9 3 3.3 2.6" />
  </svg>
)
