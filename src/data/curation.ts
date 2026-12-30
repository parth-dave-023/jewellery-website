import type { Metal } from './products'

/* How the catalogue is arranged on the page, so every row looks deliberate. Shopify
   holds the pieces themselves; this file only decides their order, which photo each
   one leads with, and which pieces are really one design in several sizes or metals.
   Every entry is a Shopify product handle, or the code a new piece's handle ends with
   (MJR2605048). An entry that is missing from the store is simply skipped, and a piece
   that isn't listed here comes after the listed ones of its category, so nothing ever
   disappears because of this file.

   Two collections share it. The new one (28 Dec 2026) is on the site: photos on white, a
   code per piece, one Shopify product per design with a Metal option. It needs only the
   first entries of DISPLAY_ORDER; the rest looks after itself (see arrange in
   products.ts). The first collection (61 pieces, photos on blue) is off the site, kept in
   Shopify as drafts: LEAD_PHOTO, GROUPS, DUPLICATES and its part of DISPLAY_ORDER are its
   rules, and they apply again by themselves the moment those pieces are published. */

/**
 * The photo a piece leads with, where Shopify's first photo is a different kind of
 * shot from its neighbours'. Named by file, so reordering photos in Shopify can't
 * make it pick the wrong one. With these, every bracelet opens laid flat in an oval
 * and every ring laid flat (not on the ring stand); the piece's other photos follow
 * in their usual order.
 */
export const LEAD_PHOTO: Record<string, string> = {
  'tennis-bracelet-yellow-gold-5-65-ct': 'tennis-bracelet-yellow-gold-5-65-ct-photo-3',
  'tennis-bracelet-white-gold-5-06-ct': 'tennis-bracelet-white-gold-5-06-ct-photo-2',
  'tennis-bracelet-white-gold-7-62-ct': 'tennis-bracelet-white-gold-7-62-ct-photo-2',
  'marquise-princess-round-bracelet-white-gold': 'marquise-princess-round-bracelet-white-gold-photo-3',
  'hexagon-bezel-bracelet-yellow-gold': 'hexagon-bezel-bracelet-yellow-gold-photo-2',
  'hexagon-bezel-bracelet-rose-gold': 'hexagon-bezel-bracelet-rose-gold-photo-3',
  'emerald-cut-tennis-bracelet-sterling-silver': 'emerald-cut-tennis-bracelet-sterling-silver-photo-3',
  'asscher-cut-tennis-bracelet-sterling-silver': 'asscher-cut-tennis-bracelet-sterling-silver-photo-2',
  'emerald-cut-tennis-bracelet-sterling-silver-21-20-ct': 'emerald-cut-tennis-bracelet-sterling-silver-21-20-ct-photo-2',
  'oval-tennis-bracelet-sterling-silver': 'oval-tennis-bracelet-sterling-silver-photo-2',
  'alternating-pear-tennis-bracelet-sterling-silver': 'alternating-pear-tennis-bracelet-sterling-silver-photo-2',
  'radiant-cut-tennis-bracelet-sterling-silver': 'radiant-cut-tennis-bracelet-sterling-silver-photo-2',
  'pear-cut-tennis-bracelet-sterling-silver': 'pear-cut-tennis-bracelet-sterling-silver-photo-2',
  'marquise-pear-bezel-bracelet-sterling-silver': 'marquise-pear-bezel-bracelet-sterling-silver-photo-2',
  'round-tennis-bracelet-white': 'round-tennis-bracelet-white-photo-2',
  'round-eternity-stacking-bands': 'round-eternity-stacking-bands-4',
  'round-half-eternity-bands': 'round-half-eternity-bands-4',
  'round-claw-set-eternity-band': 'round-claw-set-eternity-band-3',
  'oval-half-eternity-stacking-bands': 'oval-half-eternity-stacking-bands-3',
  'east-west-emerald-cut-stacking-bands': 'east-west-emerald-cut-stacking-bands-2',
}

/**
 * The gold a piece of the new collection is seen in until somebody chooses a metal, where that
 * isn't left to the mix (mix.ts): the ones in the large pictures of the home page and the menu,
 * so that those go well together.
 */
export const SEEN_IN: Record<string, Metal> = {
  // Shop by category
  MJB2605124: 'Yellow Gold',
  MJN2605192: 'White Gold',
  MJE2605119: 'Yellow Gold',
  MJR2605386: 'Rose Gold',
  // The menu and the finder's first question
  MJB2605122: 'Yellow Gold',
  MJN2605146: 'White Gold',
  MJE2605199: 'Rose Gold',
  MJR2605069: 'Yellow Gold',
  // Turn it yourself
  MJR2605394: 'Yellow Gold',
  MJN2605063: 'Rose Gold',
  MJE2605103: 'White Gold',
  MJB2606031: 'Yellow Gold',
  // Shop by style
  MJB2605176: 'Yellow Gold',
  MJR2605150: 'White Gold',
  MJE2607031: 'Rose Gold',
  MJN2606022: 'Yellow Gold',
  // How to read the details, and Ask us
  MJN2605195: 'Rose Gold',
  MJR2605184: 'Yellow Gold',
  // The first ring: the one beside it is yellow (Turn it yourself)
  MJR2607051: 'Rose Gold',
}

/**
 * Golds in which a piece's photos don't look their best: the mix leaves those out for it.
 * (A visitor who chooses that metal sees them, of course.)
 */
export const NOT_SEEN_IN: Partial<Record<Metal, string[]>> = {
  // The stones or the rim look grey or black.
  'White Gold': [
    'MJN2605133', 'MJE2605157', 'MJE2607032', 'MJE2607036', 'MJE2607037', 'MJE2607039', 'MJR2605125', 'MJR2605171',
    'MJR2605376', 'MJR2605377', 'MJR2605381', 'MJR2605383', 'MJR2605387', 'MJR2607038', 'MJR2607049', 'MJR2607054',
    'MJR2607055',
  ],
  // Red shows between the stones; the last two have no photo from the front in it.
  'Yellow Gold': ['MJB2605126', 'MJR2605368', 'MJR2605384', 'MJR2605215', 'MJN2605003'],
  'Rose Gold': [
    'MJB2605126', 'MJR2605368', 'MJR2605384', 'MJB2605161', 'MJE2605039', 'MJE2605112', 'MJE2605170', 'MJR2605034',
    'MJR2605375',
  ],
}

/**
 * One design offered in several sizes or metals. The shop shows it once, with its
 * sizes and metals to pick from on the card and in the piece's window; each option
 * is still its own Shopify product (own photos, price, stock and checkout).
 * New pieces don't need a line here: give them the same design name in Shopify (the
 * product's spec.design field), or one of the names below to join that group.
 * `members` is in order of preference: the first one the shopper's filters allow is
 * the one shown first. Pieces that differ in the colour of their stones (the blush,
 * scarlet, rose and azure bracelets) stay separate on purpose.
 */
export interface DesignGroup {
  id: string
  name: string
  members: string[]
}

export const GROUPS: DesignGroup[] = [
  {
    id: 'round-tennis-bracelet',
    name: 'Round Tennis Bracelet',
    members: [
      'tennis-bracelet-white-gold-5-06-ct',
      'tennis-bracelet-yellow-gold-5-65-ct',
      'tennis-bracelet-white-gold-3-47-ct',
      'tennis-bracelet-white-gold-7-62-ct',
      'petite-tennis-bracelet-white',
      'petite-tennis-bracelet-yellow',
      'classic-round-tennis-bracelet',
    ],
  },
  {
    id: 'east-west-emerald-cut-bracelet',
    name: 'East-West Emerald-Cut Bracelet',
    members: ['east-west-emerald-cut-bracelet-white-gold', 'east-west-emerald-cut-bracelet-yellow-gold'],
  },
  {
    id: 'emerald-cut-tennis-bracelet',
    name: 'Emerald-Cut Tennis Bracelet',
    members: [
      'emerald-cut-tennis-bracelet-white-gold-35-05-ct',
      'emerald-cut-tennis-bracelet-sterling-silver',
      'emerald-cut-tennis-bracelet-sterling-silver-21-20-ct',
    ],
  },
  {
    id: 'asscher-tennis-bracelet',
    name: 'Asscher-Cut Tennis Bracelet',
    members: ['asscher-cut-tennis-bracelet-yellow', 'asscher-cut-tennis-bracelet-sterling-silver'],
  },
  {
    id: 'pear-tennis-bracelet',
    name: 'Pear-Cut Tennis Bracelet',
    members: ['pear-cut-tennis-bracelet', 'pear-cut-tennis-bracelet-sterling-silver'],
  },
  {
    id: 'hexagon-bezel-bracelet',
    name: 'Hexagon Bezel Bracelet',
    members: ['hexagon-bezel-bracelet-yellow-gold', 'hexagon-bezel-bracelet-rose-gold'],
  },
  {
    id: 'tennis-necklace',
    name: 'Tennis Necklace',
    members: ['tennis-necklace-white-gold-11-01-ct', 'tennis-necklace-white-gold-10-01-ct', 'tennis-necklace-white-gold-17-15-ct'],
  },
]

/**
 * Pieces listed twice in Shopify. The first is the same necklace as the second
 * (same 17.15 ct, same stones), so the shop shows it once; a link to the first
 * one opens the second.
 */
export const DUPLICATES: Record<string, string> = {
  'classic-tennis-necklace': 'tennis-necklace-white-gold-17-15-ct',
}

/**
 * Order within each category (categories themselves go Bracelets, Necklaces,
 * Earrings, Rings). The new collection first: the dozen each category opens with, picked
 * so that no two are alike in cut and setting. (A design in several carat weights shows
 * the one listed here first.) Then the first collection, where neighbours are matched by
 * the tone of their photos — the darker studio shots together, then the lighter ones —
 * and, where tones are alike, by metal, stone shape or stone colour. A group's name
 * stands for all its options.
 */
export const DISPLAY_ORDER: string[] = [
  /* ---- The new collection ---- */
  // Bracelets
  'MJB2605124', // oval tennis
  'MJB2605175', // marquise leaves
  'MJB2606031', // open cuff
  'MJB2605126', // emerald-cut tennis
  'MJB2605127', // heart tennis
  'MJB2605130', // round tennis with a centre stone
  'MJB2605185', // mixed cuts
  'MJB2605081', // oval bangle
  'MJB2605122', // round tennis
  'MJB2605137', // alternating pears
  'MJB2605176', // ovals and emerald cuts
  'MJB2605139', // channel-set baguettes
  // Necklaces
  'MJN2605195', // emerald-cut halos on a tennis line
  'MJN2605131', // bezel-set emerald cut
  'MJN2605063', // circle of ovals and emerald cuts
  'MJN2605198', // oval lariat
  'MJN2605014', // pear and oval, toi et moi
  'MJN2605184', // heart tennis
  'MJN2605038', // bold cross
  'MJN2605140', // compass-set cushion
  'MJN2605021', // flower stations
  'MJN2605183', // mixed cuts on a chain
  'MJN2606002', // puppy
  'MJN2605134', // bezel-set marquise
  // Earrings
  'MJE2606025', // emerald cuts under marquise crowns
  'MJE2605103', // pear halo drops
  'MJE2605116', // wide baguette hoops
  'MJE2605193', // heart studs
  'MJE2607012', // wing climbers
  'MJE2605014', // baguette bursts
  'MJE2605199', // oval halos
  'MJE2605120', // pear hoops
  'MJE2606016', // paw prints
  'MJE2605154', // double round drops
  'MJE2607036', // Asscher studs
  'MJE2605039', // star flowers
  // Rings
  'MJR2607051', // oval with pear shoulders
  'MJR2605394', // pear and marquise, toi et moi
  'MJR2607047', // emerald cut on a baguette band
  'MJR2605261', // oval eternity band
  'MJR2605019', // flower halo
  'MJR2607043', // marquise with cluster shoulders
  'MJR2605368', // graduated emerald-cut band
  'MJR2605143', // pear on a double band
  'MJR2605388', // three princess cuts
  'MJR2607044', // radiant on an emerald-cut band
  'MJR2605259', // heart eternity band
  'MJR2605007', // round between two pears

  /* ---- The first collection ---- */
  // Bracelets: the darker shots (white gold, then yellow), then the lighter ones
  'marquise-round-bracelet-white-gold',
  'marquise-princess-round-bracelet-white-gold',
  'east-west-emerald-cut-bracelet',
  'round-tennis-bracelet',
  'round-tennis-bracelet-white',
  'emerald-cut-tennis-bracelet',
  'radiant-cut-tennis-bracelet-sterling-silver',
  'oval-tennis-bracelet-sterling-silver',
  'alternating-pear-tennis-bracelet-sterling-silver',
  'marquise-pear-bezel-bracelet-sterling-silver',
  'hexagon-bezel-bracelet',
  'baguette-bangle-pair-yellow-gold',
  'asscher-tennis-bracelet',
  'yellow-radiant-white-oval-bracelet',
  'pear-tennis-bracelet',
  'blush-accent-tennis-bracelet',
  'rose-pear-accent-tennis-bracelet',
  'scarlet-accent-tennis-bracelet',
  'azure-white-tennis-bracelet',
  // Necklaces: darker to lighter
  'pear-cut-y-necklace-peach-drop',
  'tennis-necklace',
  'emerald-cut-tennis-necklace',
  'emerald-cut-statement-necklace',
  'blush-pear-drop-necklace',
  // Earrings: the three on dark velvet, the three on teal leather, then the others from
  // darker to lighter, the two green halos side by side
  'double-heart-stud-earrings',
  'round-princess-drop-earrings',
  'marquise-pear-drop-earrings',
  'butterfly-stud-earrings',
  'heart-cluster-stud-earrings',
  'oval-flower-stud-earrings',
  'pave-hoop-earrings',
  'blue-heart-halo-stud-earrings',
  'cushion-cut-stud-earrings',
  'round-studs-green-halo',
  'blue-oval-studs-green-halo',
  // Rings, by stone shape: round, oval, pear, then emerald cuts and the green band
  'round-claw-set-eternity-band',
  'round-eternity-stacking-bands',
  'round-half-eternity-bands',
  'bezel-set-oval-eternity-band',
  'oval-half-eternity-stacking-bands',
  'east-west-oval-eternity-band',
  'bezel-set-pear-eternity-band',
  'alternating-pear-eternity-band',
  'five-stone-band',
  'east-west-emerald-cut-band',
  'east-west-emerald-cut-stacking-bands',
  'green-stone-eternity-band',
]
