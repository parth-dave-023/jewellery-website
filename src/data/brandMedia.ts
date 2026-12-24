/**
 * The client's brand films and photos (sent on WhatsApp, 23–24 Dec 2026). They are
 * AI-made mood pictures for the look of the site, not photos of pieces in the shop,
 * so they are never shown as a product's own photos and never link to one.
 *
 * They live in the store's Files (Shopify admin › Content › Files), named mj-film-…
 * and mj-mood-…. Claude trimmed the "Launching soon" end card off every film and took
 * the sound out (they always play muted), and cropped the phone-screenshot frame off
 * the cat pendant photo; nothing else was changed.
 *
 * Shopify's own streaming copies of the upright films are smaller than what the
 * client sent (404 px wide instead of 576), and the full-size video uploads can't be
 * streamed, which iPhones need. So the upright films play their own web copies,
 * uploaded as plain files (mj-film-…-web.mp4, same size and look as the client's).
 * The wide film plays Shopify's 720p copy, which is its full size. Posters are each
 * film's first frame, made by Shopify.
 */
export interface BrandFilm {
  kind: 'film'
  id: string
  src: string
  poster: string
  /** The film's own frame size (its shape decides where it is used). */
  width: number
  height: number
  label: string
}

export interface BrandPhoto {
  kind: 'photo'
  id: string
  src: string
  width: number
  height: number
  label: string
}

export type BrandMedia = BrandFilm | BrandPhoto

const FILES = 'https://cdn.shopify.com/s/files/1/0715/0252/8621/files'
/** An upright film: its web copy in Files, and the poster Shopify made for its video upload. */
const tallFilm = (id: string, key: string, version: string, width: number, height: number, label: string): BrandFilm => ({
  kind: 'film',
  id,
  src: `${FILES}/mj-film-${id}-tall-web.mp4?v=1798115944`,
  poster: `${FILES}/preview_images/${key}.thumbnail.0000000000.jpg?v=${version}`,
  width,
  height,
  label,
})
const photo = (id: string, width: number, height: number, label: string): BrandPhoto => ({
  kind: 'photo',
  id,
  src: `${FILES}/mj-mood-${id}.jpg?v=1798114510`,
  width,
  height,
  label,
})

export const CAT_FILM_TALL = tallFilm('cat-collection', 'e9bf1deb947a435aada276acf525d300', '1798114527', 576, 1024, 'Cat-motif jewellery, worn')
const LEAF_RING = tallFilm('leaf-ring', 'f2cf8a5170ea474097c32b937a894fc8', '1798114526', 576, 1024, 'A pink stone ring with green leaves')
const YELLOW_BAND = tallFilm('yellow-eternity', '3108199d17be47cb8a30cd3d1c3d4526', '1798114519', 352, 624, 'A yellow oval-stone eternity band')
const PINK_BAND = tallFilm('pink-eternity', '5f8797288bed4b0d9b76b1f5417d7742', '1798114520', 576, 1024, 'A pink square-cut eternity band')
const PINK_SOLITAIRE = tallFilm('pink-solitaire', '9f3d797af7bc46dd96289c7fabad6f0e', '1798114525', 576, 1024, 'A pink oval solitaire ring')

const WIDE_KEY = 'd8418f6e47294aee9bfa9a875caa478e'
export const CAT_FILM_WIDE: BrandFilm = {
  kind: 'film',
  id: 'cat-collection-wide',
  src: `https://cdn.shopify.com/videos/c/vp/${WIDE_KEY}/${WIDE_KEY}.HD-720p-3.0Mbps-106489733.mp4`,
  poster: `${FILES}/preview_images/${WIDE_KEY}.thumbnail.0000000000.jpg?v=1798114533`,
  width: 1280,
  height: 720,
  label: 'Cat-motif jewellery, from a walking cat to the finished pieces',
}

/** Upright films: behind the hero on phones and other upright screens, in turn. */
export const TALL_FILMS: BrandFilm[] = [CAT_FILM_TALL, LEAF_RING, PINK_SOLITAIRE, PINK_BAND, YELLOW_BAND]

/** Wide films: behind the hero on laptops and other wide screens. */
export const WIDE_FILMS: BrandFilm[] = [CAT_FILM_WIDE]

const CAT_PENDANT = photo('cat-pendant', 900, 1550, 'A cat pendant with orange stone eyes, worn')
const PACKAGING = photo('packaging', 1600, 1600, 'Minimalist Jewellery packaging with cat-motif pieces')
const LEAF_HAND = photo('leaf-ring-hand', 1280, 1600, 'The pink and green leaf ring on a hand')
const LEAF_CLOSE = photo('leaf-ring-close', 1280, 1600, 'The pink and green leaf ring, close up')
const CAT_LINE = photo('cat-line-pendant', 720, 1280, 'A line-drawn cat pendant, worn')
const LEAF_FLOWERS = photo('leaf-ring-flowers', 1280, 1600, 'The pink and green leaf ring among flowers')

/**
 * The moodboard further down the home page: every photo, and every upright film,
 * films and photos taking turns, the same piece never twice in a row. It starts away
 * from the cat films, which open on the same walking cat as the hero's wide film. The wide film joins it on upright screens, where the
 * hero shows the upright films instead.
 */
export const MOODBOARD: BrandMedia[] = [
  LEAF_RING,
  CAT_PENDANT,
  PINK_SOLITAIRE,
  LEAF_HAND,
  CAT_FILM_TALL,
  PACKAGING,
  YELLOW_BAND,
  LEAF_FLOWERS,
  PINK_BAND,
  CAT_LINE,
  LEAF_CLOSE,
]
