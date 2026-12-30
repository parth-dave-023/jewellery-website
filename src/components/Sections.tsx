import { useEffect, useMemo, useState } from 'react'
import {
  ASK_PIECE,
  CATEGORY_TILES,
  EDITS,
  FAQS,
  GLOSSARY,
  SPEC_EXAMPLE,
  TURN_PIECES,
} from '../data/content'
import {
  NEW_ARRIVALS,
  PHOTO_WIDTHS,
  TYPES,
  allMetalsLabel,
  canHover,
  caratLabel,
  displayName,
  offerLine,
  optionsOf,
  seenIn,
  shapeLabel,
  sized,
  specLine,
  srcSetFor,
  toCards,
  wornPhoto,
  type Product,
} from '../data/products'
import { contactPageText } from '../native'
import { isShopify } from '../shopify'
import { pageCovered, scrollToSection, useStore } from '../store'
import ContactForm, { sentOnContactPage } from './ContactForm'
import MetalSwitch from './MetalSwitch'
import OptionPicker, { usePicked } from './OptionPicker'
import ProductCard from './ProductCard'
import Turntable, { canTurn } from './Turntable'

/* ---------- Shop by category ---------- */

/** How wide one category tile is drawn for 1–4 tiles (matches .cats-grid in global.css). */
const tileSizes = (n: number) =>
  n >= 4
    ? '(max-width: 1024px) 46vw, 25vw'
    : n === 3
      ? '(max-width: 560px) 46vw, 33vw'
      : n === 2
        ? '50vw'
        : '(max-width: 560px) 92vw, 520px'

/** Wider photos (the listing example and the Ask us panel) get a wider choice of sizes. */
const WIDE_WIDTHS = [400, 600, 800, 1000, 1200]

export function CategoryTiles() {
  const { state, shopWithFilters } = useStore()
  if (CATEGORY_TILES.length === 0) return null
  const tiles = CATEGORY_TILES.map((t) => {
    const piece = seenIn(t.piece, state.metal)
    const photo = wornPhoto(piece) ?? piece.images[0]
    return { ...t, piece, photo, alt: piece.images.find((u) => u !== photo) }
  })
  return (
    <section className="cats container" aria-labelledby="cats-title">
      <div className="sec-head row">
        <div>
          <span className="eyebrow">THE COLLECTION</span>
          <h2 id="cats-title">Shop by category</h2>
        </div>
      </div>
      <div className={`cats-grid n${CATEGORY_TILES.length}`}>
        {tiles.map((t) => (
          <a
            key={t.type}
            className="cat-tile"
            href={`/collections/${t.type.toLowerCase()}`}
            onClick={(e) => {
              e.preventDefault()
              shopWithFilters({ types: [t.type] })
            }}
          >
            <span className="cat-media">
              <img
                src={sized(t.photo, 600)}
                srcSet={srcSetFor(t.photo, PHOTO_WIDTHS)}
                sizes={tileSizes(tiles.length)}
                alt={t.piece.name}
                loading="lazy"
                decoding="async"
              />
              {/* The second photo only fades in on mouse hover, so touch screens skip it. */}
              {t.alt && canHover && (
                <img
                  className="cat-alt"
                  src={sized(t.alt, 600)}
                  srcSet={srcSetFor(t.alt, PHOTO_WIDTHS)}
                  sizes={tileSizes(tiles.length)}
                  alt=""
                  aria-hidden
                  loading="lazy"
                  decoding="async"
                />
              )}
            </span>
            <span className="cat-label">
              <span className="cat-name">{t.type}</span>
              <span className="cat-count">
                {t.count} {t.count === 1 ? 'piece' : 'pieces'}
              </span>
            </span>
          </a>
        ))}
      </div>
    </section>
  )
}

/* ---------- New this season ---------- */

const PAGE = 4

/**
 * The new pieces one category at a time, four to a page, so a row never mixes, say,
 * a bracelet with a ring.
 */
export function NewArrivals() {
  const { metal } = useStore().state
  const tabs = useMemo(() => {
    const pieces = NEW_ARRIVALS.map((p) => seenIn(p, metal))
    return TYPES.map((type) => ({ type, cards: toCards(pieces.filter((p) => p.type === type)) })).filter((t) => t.cards.length > 0)
  }, [metal])
  const [tab, setTab] = useState(0)
  const [page, setPage] = useState(0)
  if (tabs.length === 0) return null
  const current = tabs[Math.min(tab, tabs.length - 1)]
  const pages = Math.ceil(current.cards.length / PAGE)
  const shown = current.cards.slice(page * PAGE, page * PAGE + PAGE)
  const two = (n: number) => String(n).padStart(2, '0')

  return (
    <section id="new" className="newin" aria-labelledby="newin-title">
      <div className="container">
        <div className="newin-head">
          <div>
            <span className="eyebrow">JUST IN</span>
            <h2 id="newin-title">New this season</h2>
            <MetalSwitch />
          </div>
          {tabs.length > 1 && (
            <div className="seg newin-tabs" role="tablist" aria-label="New pieces by category">
              {tabs.map((t, i) => (
                <button
                  key={t.type}
                  role="tab"
                  aria-selected={t === current}
                  className={t === current ? 'on' : ''}
                  onClick={() => {
                    setTab(i)
                    setPage(0)
                  }}
                >
                  {t.type.toUpperCase()}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="newin-grid" role="tabpanel" aria-label={current.type}>
          {shown.map((c) => (
            <ProductCard
              key={c.key}
              product={c.product}
              options={c.options}
              sizes="(max-width: 345px) 92vw, (max-width: 1024px) 46vw, 320px"
            />
          ))}
        </div>
        {pages > 1 && (
          <div className="pager" role="group" aria-label={`New ${current.type.toLowerCase()}, pages`}>
            <button className="pager-btn" onClick={() => setPage((p) => (p - 1 + pages) % pages)} aria-label="Previous pieces">
              ←
            </button>
            <span className="pager-count mono">
              {two(page + 1)} / {two(pages)}
            </span>
            <button className="pager-btn" onClick={() => setPage((p) => (p + 1) % pages)} aria-label="Next pieces">
              →
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

/* ---------- Collections (curated edits) ---------- */

export function EditsBand() {
  const { state, shopWithFilters } = useStore()
  if (EDITS.length === 0) return null
  const photo = (p: Product) => seenIn(p, state.metal).images[0]
  return (
    <section className="edits container" aria-labelledby="edits-title">
      <div className="sec-head row">
        <div>
          <span className="eyebrow">THE COLLECTION</span>
          <h2 id="edits-title">Shop by style</h2>
        </div>
        <p className="sec-sub">Choose one to see only those pieces.</p>
      </div>
      <div className="edits-grid">
        {EDITS.map((e) => (
          <button key={e.id} className="edit-card" onClick={() => shopWithFilters(e.filters)}>
            <span className="edit-media">
              <img
                src={sized(photo(e.piece), 600)}
                srcSet={srcSetFor(photo(e.piece), PHOTO_WIDTHS)}
                sizes="(max-width: 560px) 92vw, (max-width: 1024px) 46vw, 25vw"
                alt=""
                loading="lazy"
                decoding="async"
              />
            </span>
            <span className="edit-head">
              <span className="edit-title">{e.title}</span>
              <span className="edit-count mono">{e.count}</span>
            </span>
            <span className="edit-blurb">{e.blurb}</span>
            <span className="text-link">See these pieces →</span>
          </button>
        ))}
      </div>
    </section>
  )
}

/* ---------- Turn it yourself ---------- */

/** One piece, large, to turn by hand in any of its metals, and three more to put in its place. */
export function TurnStage() {
  const { state, dispatch } = useStore()
  const [at, setAt] = useState(0)
  const pieces = TURN_PIECES.map((p) => seenIn(p, state.metal))
  const first = pieces[at]
  const options = first ? optionsOf(first).filter((o) => o.handle === first.handle && canTurn(o)) : []
  const { product, picked, pick } = usePicked(first, options)
  if (pieces.length < 2) return null
  return (
    <section id="films" className="turnit" aria-labelledby="turnit-title">
      <div className="container turnit-inner">
        <div className="turnit-copy">
          <span className="eyebrow">EVERY SIDE</span>
          <h2 id="turnit-title">Turn it yourself</h2>
          <p>
            See a piece from every side before you choose it. Drag it left or right, or move the slider under it. Look
            for 360° on a photo to do the same with that piece.
          </p>
        </div>
        <div className="turnit-stage">
          <Turntable key={product.handle} product={product} covered={pageCovered(state)} />
        </div>
        <div className="turnit-side">
          <div className="turnit-piece">
            <h3>{displayName(product)}</h3>
            <p>{picked || state.metal ? specLine(product) : offerLine(product)}</p>
            <OptionPicker options={options} current={product} onPick={pick} />
            <button className="text-link" onClick={() => dispatch({ type: 'openQuick', id: product.id })}>
              See this piece →
            </button>
          </div>
          <div className="turnit-picks" role="group" aria-label="Pieces to turn">
            {pieces.map((p, i) => (
              <button
                key={p.handle}
                className={i === at ? 'on' : ''}
                aria-pressed={i === at}
                aria-label={displayName(p)}
                onClick={() => setAt(i)}
              >
                <img src={sized(p.images[0], 200)} alt="" loading="lazy" decoding="async" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- How we list a piece ---------- */

export function HowWeList() {
  const { state, dispatch } = useStore()
  const p = SPEC_EXAMPLE && seenIn(SPEC_EXAMPLE, state.metal)
  const rows: [string, string | undefined][] = p
    ? [
        ['Metal', allMetalsLabel(p)],
        ['Stones', p.stoneDetail ?? shapeLabel(p)],
        ['Total carat weight', p.carat !== undefined ? caratLabel(p.carat) : undefined],
        ['Metal weight', p.metalWeight !== undefined ? `${p.metalWeight.toFixed(2)} g` : undefined],
        ['Stone type', p.stone],
      ]
    : []
  return (
    <section className="listing" aria-labelledby="listing-title">
      <div className="container listing-inner">
        {p && (
          <div className="listing-example">
            <button className="listing-photo" onClick={() => dispatch({ type: 'openQuick', id: p.id })} aria-label={`Open ${p.name}`}>
              <img
                src={sized(p.images[0], 800)}
                srcSet={srcSetFor(p.images[0], WIDE_WIDTHS)}
                sizes="(max-width: 560px) 92vw, (max-width: 1024px) 80vw, 520px"
                alt={p.name}
                loading="lazy"
                decoding="async"
              />
            </button>
            <div className="tag-card">
              <p className="tag-title">{p.name}</p>
              <dl>
                {rows
                  .filter((r): r is [string, string] => !!r[1])
                  .map(([k, v]) => (
                    <div key={k} className="tag-row">
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
              </dl>
            </div>
          </div>
        )}
        <div className="listing-copy">
          <span className="eyebrow">GOOD TO KNOW</span>
          <h2 id="listing-title">How to read the details</h2>
          <p>
            Every piece lists the metals it comes in, how many stones it has, how they are cut and what they weigh
            together. Here is what the words mean.
          </p>
          <dl className="glossary">
            {GLOSSARY.map((g) => (
              <div key={g.term} className="gloss-row">
                <dt className="mono">{g.term}</dt>
                <dd>{g.meaning}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

/* ---------- FAQ ---------- */

export function Faq() {
  return (
    <section id="faq" className="faq container" aria-labelledby="faq-title">
      <div className="sec-head row">
        <div>
          <span className="eyebrow">QUESTIONS</span>
          <h2 id="faq-title">Before you order</h2>
        </div>
      </div>
      <dl className="faq-grid">
        {FAQS.map((f) => (
          <div key={f.q} className="faq-item">
            <dt>{f.q}</dt>
            <dd>{f.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/* ---------- Ask us ---------- */

/** The contact form beside a photo: near the foot of the home page, and the whole of the contact page. */
export function AskUs({ page = false }: { page?: boolean }) {
  const { state, dispatch } = useStore()
  const feature = ASK_PIECE && seenIn(ASK_PIECE, state.metal)
  const photo = feature && (wornPhoto(feature) ?? feature.images[0])
  const Title = page ? 'h1' : 'h2'
  return (
    <section id="contact" className={`askus container ${page ? 'page' : ''}`} aria-labelledby="askus-title">
      <div className={`askus-inner ${photo ? '' : 'solo'}`}>
        <div className="askus-copy">
          <span className="eyebrow">ASK US</span>
          <Title id="askus-title">Have a piece in mind?</Title>
          <p>
            A price, a size, a different stone, or something made to your own design — write to us and we will reply
            with the details.
          </p>
          {page && contactPageText && <div className="askus-text" dangerouslySetInnerHTML={{ __html: contactPageText }} />}
          <ContactForm alreadySent={page && sentOnContactPage} />
        </div>
        {photo && feature && (
          <button className="askus-media" onClick={() => dispatch({ type: 'openQuick', id: feature.id })} aria-label={`Open ${displayName(feature)}`}>
            <img
              src={sized(photo, 800)}
              srcSet={srcSetFor(photo, WIDE_WIDTHS)}
              sizes="(max-width: 1024px) 94vw, (max-width: 1340px) 42vw, 560px"
              alt={displayName(feature)}
              loading={page ? 'eager' : 'lazy'}
              decoding="async"
            />
          </button>
        )}
      </div>
    </section>
  )
}

/* ---------- Newsletter ---------- */

export function Newsletter() {
  const [done, setDone] = useState(false)

  // Shopify sends subscribers back to the page with ?customer_posted=true.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('customer_posted') === 'true') {
      setDone(true)
      setTimeout(() => scrollToSection('newsletter', 'instant', 'center'), 60)
    }
  }, [])

  return (
    <section id="newsletter" className="newsletter" aria-labelledby="newsletter-title">
      <div className="container newsletter-inner">
        <span className="eyebrow">NEW PIECES, BY EMAIL</span>
        <h2 id="newsletter-title">Hear when something new arrives</h2>
        <p>Only when there is something new to show you. Unsubscribe from any email.</p>
        {done ? (
          <p className="newsletter-done">Thank you — you are on the list.</p>
        ) : !import.meta.env.DEV || isShopify ? (
          // Shopify's own customer form: the address is saved as a subscribed customer in Shopify admin.
          <form className="newsletter-form" method="post" action="/contact#newsletter" acceptCharset="UTF-8">
            <input type="hidden" name="form_type" value="customer" />
            <input type="hidden" name="utf8" value="✓" />
            <input type="hidden" name="contact[tags]" value="newsletter" />
            <input type="email" name="contact[email]" required placeholder="Your email" aria-label="Email address" autoComplete="email" />
            <button className="btn-ink" type="submit">
              Subscribe
            </button>
          </form>
        ) : (
          <form
            className="newsletter-form"
            onSubmit={(e) => {
              e.preventDefault()
              setDone(true)
            }}
          >
            <input type="email" required placeholder="Your email" aria-label="Email address" />
            <button className="btn-ink" type="submit">
              Subscribe
            </button>
          </form>
        )}
      </div>
    </section>
  )
}
