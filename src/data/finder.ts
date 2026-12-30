import {
  EMPTY_FILTERS,
  METALS,
  PRODUCTS,
  SHAPES,
  STYLES,
  TYPES,
  listed,
  piecesIn,
  puritiesIn,
  styleLabel,
  toCards,
  type Card,
  type Filters,
  type Metal,
  type Product,
  type ProductType,
  type Shape,
  type Style,
} from './products'

/**
 * "Find your piece" (components/Finder.tsx): the whole shop, narrowed down one answer at a
 * time. An answer is only offered while there is a piece for it, and every picture along the
 * way is one of those pieces.
 */
export interface Picks {
  type?: ProductType
  look?: Look
  shape?: Shape
  metal?: Metal
}

/** One answer to "Which style?": what it is called, what that looks like, and the shop's styles it stands for. */
export interface Look {
  name: string
  note: string
  styles: Style[]
}

/* Each style in plain words. Styles with only a few necklaces share an answer. */
const LOOKS: Partial<Record<ProductType, Look[]>> = {
  Rings: [
    { styles: ['Solitaire'], name: 'Solitaire', note: 'One stone on its own' },
    { styles: ['Pave'], name: 'Pavé', note: 'Small stones along the band' },
    { styles: ['Three-Stone'], name: 'Three-stone', note: 'A stone on either side' },
    { styles: ['Halo'], name: 'Halo', note: 'A frame of small stones' },
    { styles: ['Eternity'], name: 'Eternity', note: 'Stones all the way round' },
    { styles: ['Band'], name: 'Band', note: 'A row across the front' },
    { styles: ['Cluster'], name: 'Cluster', note: 'Stones grouped together' },
    { styles: ['Statement'], name: 'Statement', note: 'Big, bold stones' },
  ],
  Necklaces: [
    { styles: ['Solitaire'], name: 'Solitaire', note: 'One stone on a chain' },
    { styles: ['Tennis'], name: 'Tennis', note: 'A row of stones' },
    { styles: ['Cross'], name: 'Cross', note: 'Plain or full of stones' },
    { styles: ['Pendant', 'Cluster', 'Drop', 'Minimalist'], name: 'Pendants and drops', note: 'Hearts, circles, groups' },
    { styles: ['Station'], name: 'Station', note: 'Stones along the chain' },
    { styles: ['Motif'], name: 'Little figures', note: 'A puppy, a key' },
  ],
  Earrings: [
    { styles: ['Stud'], name: 'Studs', note: 'Sit close on the ear' },
    { styles: ['Halo'], name: 'Halo', note: 'A frame of small stones' },
    { styles: ['Hoop'], name: 'Hoops', note: 'Small and large rings' },
    { styles: ['Motif'], name: 'Little figures', note: 'A paw print, a dragonfly' },
    { styles: ['Drop'], name: 'Drops', note: 'Hang below the ear' },
    { styles: ['Cluster'], name: 'Clusters', note: 'Stones grouped together' },
    { styles: ['Climber'], name: 'Climbers', note: 'Follow the ear upwards' },
  ],
  Bracelets: [
    { styles: ['Tennis'], name: 'Tennis', note: 'A row of stones' },
    { styles: ['Bangle'], name: 'Bangle', note: 'Firm, not a chain' },
    { styles: ['Statement'], name: 'Statement', note: 'Leaves and mixed shapes' },
  ],
}

/** The same answers as the shop's filters. (The metal is the shop's own choice: `metal` in store.tsx.) */
export const filtersOf = ({ type, look, shape }: Picks): Partial<Filters> => ({
  ...(type && { types: [type] }),
  ...(look && { styles: look.styles }),
  ...(shape && { shapes: [shape] }),
})

/** `seen`: the metal the whole shop is seen in, until they answer with one here. */
const find = (picks: Picks, seen: Metal | null = null): Product[] =>
  piecesIn({ ...EMPTY_FILTERS, ...filtersOf(picks) }, picks.metal ?? seen).filter((p) => p.images.length > 0)

export const piecesFor = (picks: Picks, seen: Metal | null = null): Card[] => toCards(find(picks, seen))

/** The piece in the picture for these answers. For a stone alone: a plain one, which shows the stone best. */
export const pieceFor = (picks: Picks, seen: Metal | null = null): Product | undefined => {
  const cards = piecesFor(picks, seen)
  return (cards.find((c) => picks.shape && !picks.look && c.product.style === 'Solitaire' && c.product.shapes[0] === picks.shape) ??
    cards.find((c) => picks.shape && c.product.shapes[0] === picks.shape) ??
    cards[0])?.product
}

/* What there is to answer, given the answers before. */
export const KINDS: ProductType[] = (['Rings', 'Necklaces', 'Earrings', 'Bracelets', 'Pendants'] as ProductType[]).filter((t) => TYPES.includes(t) && find({ type: t }).length > 0)

/** The styles of a kind of piece. One that isn't described above (new in the shop) goes by its own name. */
export const looksFor = ({ type }: Picks): Look[] => {
  const described = (type && LOOKS[type]) ?? []
  const others = STYLES.filter((s) => !described.some((l) => l.styles.includes(s))).map((s) => ({ styles: [s], name: styleLabel(s), note: '' }))
  return [...described, ...others].filter((look) => find({ type, look }).length > 0)
}
export const shapesFor = ({ type, look }: Picks): Shape[] => SHAPES.filter((shape) => find({ type, look, shape }).length > 0)
export const metalsFor = ({ type, look, shape }: Picks): Metal[] => METALS.filter((metal) => find({ type, look, shape, metal }).length > 0)

/** The answers without the later ones that no piece has any more, after an earlier one changed. */
export const possible = ({ type, look, shape, metal }: Picks): Picks =>
  [{ type, look, shape, metal }, { type, look, shape }, { type, look, metal }, { type, look }].find((p) => find(p).length > 0) ?? { type }

const PURITIES = puritiesIn(PRODUCTS)

/** The purities gold comes in, for the question about the metal. */
export const PURITY_NOTE = PURITIES.length > 1 ? `Gold comes in ${listed(PURITIES)}. You choose that on the piece.` : ''
