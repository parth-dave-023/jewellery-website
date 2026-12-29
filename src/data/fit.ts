import type { Product } from './products'

/**
 * The ring size or length a piece is made to, chosen when it is ordered.
 *
 * These never change the price (the client's Etsy shop works the same way), so they
 * are not Shopify variants: the choice travels with the order as a line item
 * property ("Ring size: US 6½"), which the shopper sees in Shopify's checkout and
 * the shop sees on the order in Shopify admin. The ranges are the ones most of the
 * client's Etsy listings use (Dec 2026); a piece's category decides which one it gets.
 */
export interface FitChoice {
  /** The picker's label, and the property's name on the order. */
  name: string
  /** What the shopper picks from, exactly as kept on the order. */
  values: string[]
}

const QUARTERS = ['', '¼', '½', '¾']

/** US ring sizes in quarter sizes: "US 3", "US 3¼", … "US 10". */
const ringSizes = (from: number, to: number): string[] => {
  const sizes: string[] = []
  for (let q = from * 4; q <= to * 4; q++) sizes.push(`US ${Math.floor(q / 4)}${QUARTERS[q % 4]}`)
  return sizes
}

/** Lengths in half inches, with centimetres for shoppers who measure in them: "7 in (17.8 cm)". */
const lengths = (from: number, to: number): string[] => {
  const all: string[] = []
  for (let half = from * 2; half <= to * 2; half++) {
    // Half an inch is 12.7 mm; counted in whole numbers so the rounding is exact.
    const cm = Math.round((half * 127) / 10) / 10
    all.push(`${half / 2} in (${cm.toFixed(1)} cm)`)
  }
  return all
}

/** The smallest and the largest US ring size the shop makes. */
const SMALLEST = 3
const LARGEST = 10

const RING: FitChoice = { name: 'Ring size', values: ringSizes(SMALLEST, LARGEST) }
const BRACELET: FitChoice = { name: 'Bracelet length', values: lengths(6, 8) }
const BANGLE: FitChoice = { name: 'Bangle length', values: lengths(5, 8) }
const NECKLACE: FitChoice = { name: 'Necklace length', values: lengths(15, 19) }

const byType = (p: Product): FitChoice | undefined => {
  if (p.type === 'Rings') return RING
  if (p.type === 'Bracelets') return p.style === 'Bangle' ? BANGLE : BRACELET
  if (p.type === 'Necklaces') return NECKLACE
  return undefined
}

/**
 * The size or length the piece is made to, if it has one (earrings and pendants
 * don't). Left out when the piece's own Shopify options already are its ring sizes
 * or lengths, so the shopper is never asked twice.
 */
export const fitFor = (p: Product): FitChoice | undefined =>
  p.optionName && /ring size|length/i.test(p.optionName) ? undefined : byType(p)

/** Every ring size the shop makes, smallest first. */
export const RING_SIZES: string[] = RING.values

/* How wide a ring is inside, in millimetres: 11.63 for US size 0, and 0.8128 more for every
   size, so US 7 is 17.3 mm across. */
const FIRST_ACROSS = 11.63 + 0.8128 * SMALLEST
const QUARTER = 0.8128 / 4

/** How many millimetres a ring size is across, inside. */
export const acrossOf = (size: string): number => FIRST_ACROSS + QUARTER * RING_SIZES.indexOf(size)

/** The ring size for so many millimetres across: between two sizes, the larger one. Undefined when the shop has none for it. */
export const sizeFor = (across: number): string | undefined =>
  RING_SIZES[Math.ceil((across - FIRST_ACROSS) / QUARTER - 0.2)]

/** True when the piece needs no size, or `value` is one of its sizes. */
export const fitOk = (p: Product, value: string | undefined): boolean => {
  const fit = fitFor(p)
  return !fit || (value !== undefined && fit.values.includes(value))
}
