import { useMoney } from '../currency'
import { NEW_ARRIVALS, SHAPES, TYPES, type Filters } from '../data/products'
import { RING_SHAPES } from '../data/finder'
import { shopInfo } from '../shopify'
import { nativeHtml } from '../native'
import { scrollToSection, useStore } from '../store'
import { useContactLink } from './ContactForm'
import { useFinderLink } from './Finder'
import { useSizerLink } from './RingSizer'

export default function Footer() {
  const { shopWithFilters } = useStore()
  const contactLink = useContactLink()
  const finderLink = useFinderLink()
  const sizerLink = useSizerLink()
  const { currency } = useMoney()

  /** On the shop page links filter in place; on a Shopify content page they are ordinary links home. */
  const shopLink = (filters: Partial<Filters>, href: string, label: string) => (
    <a
      href={href}
      onClick={(e) => {
        if (nativeHtml) return
        e.preventDefault()
        shopWithFilters(filters)
      }}
    >
      {label}
    </a>
  )
  const anchor = (id: string, label: string) => (
    <a
      href={`/#${id}`}
      onClick={(e) => {
        if (nativeHtml) return
        e.preventDefault()
        scrollToSection(id)
      }}
    >
      {label}
    </a>
  )

  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <span className="footer-mark">MINIMALIST JEWELLERY</span>
          <p>Rings, necklaces, earrings and bracelets in silver and gold — each listed with its stones.</p>
        </div>
        <div className="footer-col">
          <h3>SHOP</h3>
          <ul>
            {TYPES.map((t) => (
              <li key={t}>{shopLink({ types: [t] }, `/collections/${t.toLowerCase()}`, t)}</li>
            ))}
            {NEW_ARRIVALS.length > 0 && <li>{anchor('new', 'New this season')}</li>}
          </ul>
        </div>
        <div className="footer-col">
          <h3>BY SHAPE</h3>
          <ul>
            {SHAPES.map((s) => (
              <li key={s}>{shopLink({ shapes: [s] }, '/#shop', s)}</li>
            ))}
          </ul>
        </div>
        <div className="footer-col">
          <h3>HELP</h3>
          <ul>
            <li>
              <a {...contactLink}>Contact us</a>
            </li>
            {shopInfo.aboutPage && (
              <li>
                <a href={shopInfo.aboutPage}>About us</a>
              </li>
            )}
            <li>{anchor('faq', 'Questions')}</li>
            {RING_SHAPES.length > 0 && (
              <>
                <li>
                  <a {...finderLink}>Find your ring</a>
                </li>
                <li>
                  <a {...sizerLink}>Find your ring size</a>
                </li>
              </>
            )}
            <li>{anchor('films', 'Turn it yourself')}</li>
            {shopInfo.policies.map(([label, url]) => (
              <li key={label}>
                <a href={url}>{label}</a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="container footer-base">
        <span>© {new Date().getFullYear()} Minimalist Jewellery</span>
        <span className="mono">PRICES IN {currency}</span>
      </div>
    </footer>
  )
}
