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

const RING: FitChoice = { name: 'Ring size', values: ringSizes(3, 10) }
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

/** True when the piece needs no size, or `value` is one of its sizes. */
export const fitOk = (p: Product, value: string | undefined): boolean => {
  const fit = fitFor(p)
  return !fit || (value !== undefined && fit.values.includes(value))
}
