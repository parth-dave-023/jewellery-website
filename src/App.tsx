import { useEffect } from 'react'
import { StoreProvider, startsFiltered, useStore } from './store'
import Header from './components/Header'
import Hero from './components/Hero'
import ShapeStrip from './components/ShapeStrip'
import Collection from './components/Collection'
import {
  AskUs,
  CategoryTiles,
  EditsBand,
  Faq,
  HowWeList,
  InMotion,
  NewArrivals,
  Newsletter,
} from './components/Sections'
import { nativeHtml } from './native'
import CartView from './components/CartView'
import CheckoutView from './components/CheckoutView'
import Confirmation from './components/Confirmation'
import CartDrawer, { WishlistPanel } from './components/CartDrawer'
import QuickView from './components/QuickView'
import Footer from './components/Footer'

function ShopView() {
  return (
    <main>
      <Hero />
      <CategoryTiles />
      <ShapeStrip />
      <NewArrivals />
      <Collection />
      <EditsBand />
      <InMotion />
      <HowWeList />
      <Faq />
      <AskUs />
      <Newsletter />
    </main>
  )
}

/** A Shopify content page (policy, or a page written in Shopify admin) inside the site's header and footer. */
function NativePage() {
  return <main className="native-page container" dangerouslySetInnerHTML={{ __html: nativeHtml ?? '' }} />
}

function Shell() {
  const { state } = useStore()

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [state.view])

  // Opened on a category URL: land directly on the (already filtered) pieces.
  useEffect(() => {
    if (startsFiltered) document.getElementById('shop')?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [])

  useEffect(() => {
    const anyOverlay = state.drawerOpen || state.wishlistOpen || state.quickViewId !== null || state.searchOpen
    document.body.style.overflow = anyOverlay ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [state.drawerOpen, state.wishlistOpen, state.quickViewId, state.searchOpen])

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
      <QuickView />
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
