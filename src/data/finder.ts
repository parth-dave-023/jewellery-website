import {
  EMPTY_FILTERS,
  METALS,
  PRODUCTS,
  SHAPES,
  STYLES,
  listed,
  passes,
  puritiesIn,
  toCards,
  type Card,
  type Filters,
  type Metal,
  type Product,
  type Shape,
  type Style,
} from './products'

/**
 * "Find your ring" (components/Finder.tsx): the shop's own rings, narrowed down one choice
 * at a time. A choice is only offered while there is a ring for it, and every picture shown
 * along the way is one of those rings.
 */
export interface RingPicks {
  shape?: Shape
  style?: Style
  metal?: Metal
}

const RINGS = PRODUCTS.filter((p) => p.type === 'Rings' && p.images.length > 0)

/** The same choices as the shop's filters. */
export const ringFilters = ({ shape, style, metal }: RingPicks): Partial<Filters> => ({
  types: ['Rings'],
  ...(shape && { shapes: [shape] }),
  ...(style && { styles: [style] }),
  ...(metal && { metals: [metal] }),
})

const find = (picks: RingPicks): Product[] => {
  const filters = { ...EMPTY_FILTERS, ...ringFilters(picks) }
  return RINGS.filter((p) => passes(p, filters))
}

export const ringsFor = (picks: RingPicks): Card[] => toCards(find(picks))

/** The ring in the picture for these choices. With only a stone chosen: a plain one, which shows the stone best. */
export const ringFor = (picks: RingPicks): Product | undefined => {
  const cards = ringsFor(picks)
  return (cards.find((c) => !picks.style && c.product.style === 'Solitaire') ?? cards[0])?.product
}

/* What there is to choose from, given the other choices. */
export const RING_SHAPES: Shape[] = SHAPES.filter((shape) => find({ shape }).length > 0)
export const settingsFor = ({ shape }: RingPicks): Style[] => STYLES.filter((style) => find({ shape, style }).length > 0)
export const metalsFor = ({ shape, style }: RingPicks): Metal[] => METALS.filter((metal) => find({ shape, style, metal }).length > 0)

/** The choices without the later ones that no ring has any more, after an earlier one changed. */
export const possible = ({ shape, style, metal }: RingPicks): RingPicks =>
  [{ shape, style, metal }, { shape, style }, { shape, metal }, { shape }].find((p) => find(p).length > 0) ?? {}

/** Each setting in plain words. */
export const SETTING_NOTES: Partial<Record<Style, string>> = {
  Solitaire: 'One stone, with nothing beside it.',
  Halo: 'A frame of small stones around the main one.',
  Pave: 'A main stone on a band lined with small ones.',
  'Three-Stone': 'A main stone with one on each side.',
  Eternity: 'Stones all the way round the finger.',
  Band: 'A row of stones across the front.',
  Cluster: 'A main stone with others gathered beside it or down the band.',
  Statement: 'Bold ones: two main stones, or a very large one.',
}

const PURITIES = puritiesIn(RINGS)

/** The purities a gold ring comes in, for the metal step. */
export const PURITY_NOTE = PURITIES.length > 1 ? `In ${listed(PURITIES)}: you choose that on the ring.` : ''
