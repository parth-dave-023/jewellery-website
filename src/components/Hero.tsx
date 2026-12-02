import { useStore } from '../store'
import { asset } from '../shopifyAssets'

export default function Hero() {
  const { scrollToShop } = useStore()

  return (
    <section className="hero-photo" aria-label="Minimalist Jewellery">
        <h1 className="sr-only">Minimalist Jewellery</h1>
        <img className="hero-photo-img" src={asset('/img/hero.png')} alt="A woman wearing a fine pendant necklace and stud earrings in warm daylight" fetchPriority="high" />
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
