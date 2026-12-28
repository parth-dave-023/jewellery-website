/* How the catalogue is arranged on the page, so every row looks deliberate. Shopify
   holds the pieces themselves; this file only decides their order, which photo each
   one leads with, and which pieces are really one design in several sizes or metals.
   Every entry is a Shopify product handle. A handle that is missing from the store
   is simply skipped, and a new piece that isn't listed here goes to the end of its
   category, so nothing ever disappears because of this file. */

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
 * Earrings, Rings). Neighbours are matched by the tone of their photos — the darker
 * studio shots together, then the lighter ones — and, where tones are alike, by
 * metal, stone shape or stone colour. A group's name stands for all its options.
 */
export const DISPLAY_ORDER: string[] = [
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
