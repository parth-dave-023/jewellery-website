import { metalInPhoto } from '../shopify'
import { NOT_SEEN_IN, SEEN_IN } from './curation'
import type { Metal, Product, Style } from './products'

/* The metal each piece is seen in until somebody chooses one.

   Every piece comes in silver and in white, yellow and rose gold, but a photo can only show
   one of them. With all of them in white gold the shop looked as if it sold nothing else, and
   rows of small stones look grey in it. So the shop is a mix of the golds (the client's wish,
   30 Dec 2026), led by yellow, which stands out best on white. A piece has the same gold
   everywhere on the site, and a new one finds its place in the mix by itself.

   Pieces that look best in one certain gold, or don't in another, are listed in curation.ts. */

/** White gold is seen only where one large, bright stone carries the photo: beside many small ones it looks grey. */
const BRIGHT_IN_WHITE: Style[] = ['Solitaire', 'Three-Stone', 'Stud', 'Bangle']

/** How often each gold is seen, compared with the others. */
const SHARE = new Map<Metal, number>([
  ['Yellow Gold', 5],
  ['Rose Gold', 3],
  ['White Gold', 4],
])

/** Pieces side by side: two on phones, three beside the filters, four without them. */
const ROWS = [2, 3, 4]

/** How much it shows, in rows of each length, that the pieces around this one have the same gold: on its left and right, above and below it. */
const around = (mix: (Metal | undefined)[], i: number, m: Metal): number =>
  ROWS.reduce((sum, n) => sum + [i % n ? i - 1 : -1, (i + 1) % n ? i + 1 : -1, i - n, i + n].filter((k) => mix[k] === m).length * (6 / n), 0)

/** The golds a piece has photos of its own in. */
const goldsOf = (options: Product[]): Metal[] =>
  [...SHARE.keys()].filter((m) => options.some((p) => p.metals[0] === m && p.images[0] && metalInPhoto(p.images[0]) === m))

/** The golds to choose from for one design: none if it comes in one metal only. */
const choicesFor = (options: Product[]): Metal[] => {
  const [{ handle, style }] = options
  const code = handle.split('-').pop()!.toUpperCase()
  const golds = goldsOf(options.filter((p) => p.handle === handle))
  if (golds.length < 2) return []
  const good = golds.filter((m) => !NOT_SEEN_IN[m]?.includes(code))
  const best = good.filter((m) => m !== 'White Gold' || BRIGHT_IN_WHITE.includes(style!))
  return [golds.filter((m) => m === SEEN_IN[code]), best, good, golds].find((list) => list.length)!
}

/** The gold to see each design in, for one kind of piece in the order of the page. */
export const mixOf = (designs: Product[][]): (Metal | undefined)[] => {
  const choices = designs.map(choicesFor)
  const mix: (Metal | undefined)[] = []
  /** The new ones among them stand side by side once more, in "New this season": their places there, and their golds. */
  const places = new Map(designs.flatMap(([p], i) => (p.tag === 'New' ? [i] : [])).map((i, place) => [i, place]))
  const news: (Metal | undefined)[] = []
  /** How many of each style have each gold, so that a list of one style is a mix too. */
  const count = new Map<string, number>()
  const add = (i: number, by: number) => {
    const key = `${designs[i][0].style} ${mix[i]}`
    count.set(key, (count.get(key) ?? 0) + by)
  }
  const cost = (i: number, m: Metal): number => {
    const place = places.get(i)
    const share = (10 * ((count.get(`${designs[i][0].style} ${m}`) ?? 0) + 0.5)) / SHARE.get(m)!
    return share + around(mix, i, m) + (place === undefined ? 0 : around(news, place, m))
  }
  // The second time round, the pieces after each one have their gold too.
  for (let round = 0; round < 2; round++) {
    choices.forEach((golds, i) => {
      if (round) add(i, -1)
      const [best] = golds.map((m) => ({ m, cost: cost(i, m) })).sort((a, b) => a.cost - b.cost)
      mix[i] = best?.m ?? designs[i][0].metals[0]
      const place = places.get(i)
      if (place !== undefined) news[place] = mix[i]
      add(i, 1)
    })
  }
  return mix
}
