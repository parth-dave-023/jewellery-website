import { srcSetFor } from '../data/products'
import { startsDeepLinked, useStore } from '../store'
import { asset } from '../shopifyAssets'

/**
 * Tall screens (phones, tablets held upright) only ever see the middle of the wide
 * hero photo, so they get a square crop of it: the same framing at about half the
 * download. The theme preloads the matching file with the same media queries
 * (layout/theme.liquid), so keep the two in step.
 *
 * On the home page the theme also writes this whole section into the page as plain
 * HTML (snippets/mj-shell.liquid) so the photo and text show before the app has
 * loaded; the app then takes those elements over. Change the markup here and there
 * together: same elements, classes, text and image addresses.
 */
export const HERO_TALL = '(max-width: 900px) and (max-aspect-ratio: 39/50)'

export default function Hero() {
  const { scrollToShop } = useStore()

  return (
    <section className="hero-photo" aria-label="Minimalist Jewellery">
        <h1 className="sr-only">Minimalist Jewellery</h1>
        <picture>
          <source media={HERO_TALL} srcSet={asset('/img/hero-m.jpg')} />
          <img
            className="hero-photo-img"
            src={asset('/img/hero.png')}
            srcSet={srcSetFor(asset('/img/hero.png'), [1000, 1400, 1774])}
            sizes="(max-aspect-ratio: 9/5) 180vh, 100vw"
            alt="A woman wearing a fine pendant necklace and stud earrings in warm daylight"
            // First in line on the home page; on a product or category link the visitor
            // starts on that piece instead, so its photos go first.
            fetchPriority={startsDeepLinked ? 'low' : 'high'}
          />
        </picture>
        <div className="hero-photo-scrim" aria-hidden />
        <div className="container hero-photo-inner">
          <div className="hero-photo-copy rise">
            <span className="eyebrow">TENNIS LINES · FANCY CUTS · COLOURED STONES</span>
            <p className="hero-photo-lede">Open any piece to see it from three angles — most of them on film too.</p>
            <div className="hero-ctas">
              <button className="btn-ink" onClick={scrollToShop}>
                Shop the collection
              </button>
              <a
                className="text-link"
                href="#new"
                onClick={(e) => {
                  e.preventDefault()
                  document.getElementById('new')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
              >
                New this season
              </a>
            </div>
          </div>
        </div>
        <button className="hero-scroll" onClick={scrollToShop} aria-label="Scroll to the collection">
          <span>Scroll</span>
          <span className="hero-scroll-line" aria-hidden />
        </button>
    </section>
  )
}
