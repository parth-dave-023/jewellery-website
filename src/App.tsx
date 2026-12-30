import { useEffect } from 'react'
import { StoreProvider, pageCovered, scrollToSection, startsFiltered, useStore } from './store'
import Header from './components/Header'
import Hero from './components/Hero'
import Collection from './components/Collection'
import Moodboard from './components/Moodboard'
import {
  AskUs,
  CategoryTiles,
  EditsBand,
  Faq,
  HowWeList,
  NewArrivals,
  Newsletter,
  TurnStage,
} from './components/Sections'
import { contactPageText, nativeHtml } from './native'
import CartView from './components/CartView'
import CheckoutView from './components/CheckoutView'
import Confirmation from './components/Confirmation'
import CartDrawer, { WishlistPanel } from './components/CartDrawer'
import { ContactWindow } from './components/ContactForm'
import Finder, { FinderBand } from './components/Finder'
import QuickView from './components/QuickView'
import RingSizer from './components/RingSizer'
import Footer from './components/Footer'

function ShopView() {
  return (
    <main>
      <Hero />
      <CategoryTiles />
      <NewArrivals />
      <FinderBand />
      <TurnStage />
      <Moodboard />
      <Collection />
      <EditsBand />
      <HowWeList />
      <Faq />
      <AskUs />
      <Newsletter />
    </main>
  )
}

/** A Shopify content page (policy, or a page written in Shopify admin) inside the site's header and footer. */
function NativePage() {
  if (contactPageText !== null)
    return (
      <main className="contact-page">
        <AskUs page />
      </main>
    )
  return <main className="native-page container" dangerouslySetInnerHTML={{ __html: nativeHtml ?? '' }} />
}

function Shell() {
  const { state } = useStore()

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [state.view])

  // Opened on a collection's address: land directly on the pieces (filtered, if it asks for that).
  // Opened with a section in the address (/#films, e.g. from a footer link on the
  // About page): land on that section, which the scroll to the top above would undo.
  useEffect(() => {
    if (startsFiltered) document.getElementById('shop')?.scrollIntoView({ block: 'start', behavior: 'instant' })
    else if (window.location.hash.length > 1) scrollToSection(window.location.hash.slice(1), 'instant')
  }, [])

  const covered = pageCovered(state)
  useEffect(() => {
    document.body.style.overflow = covered ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [covered])

  return (
    <>
      <Header />
      {state.view === 'shop' && (nativeHtml ? <NativePage /> : <ShopView />)}
      {state.view === 'cart' && <CartView />}
      {/* Local previews only: the demo checkout (sample card fields) and its
          confirmation are left out of the store's build entirely. On the store,
          checkout is always Shopify's own hosted checkout. */}
      {import.meta.env.DEV && state.view === 'checkout' && <CheckoutView />}
      {import.meta.env.DEV && state.view === 'confirmation' && <Confirmation />}
      {(state.view === 'shop' || state.view === 'cart') && <Footer />}
      <CartDrawer />
      <WishlistPanel />
      <Finder />
      <QuickView />
      <ContactWindow />
      <RingSizer />
    </>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  )
}
