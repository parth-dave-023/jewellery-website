// LOCAL PREVIEW ONLY. A snapshot of the live Shopify catalogue
// (previewCatalog.json, copied from the store's own product feed) so `npm run dev`
// has the real pieces to show. It is never used on the store: there the theme
// injects the live catalogue, and this data is dropped from the production build.
// Prices and stock mirror Shopify at the time of the snapshot — Shopify admin is
// the only place to change them.
import type { InjectedProduct } from '../shopify'
import snapshot from './previewCatalog.json'

/** Built on demand (not at import) so the production build can drop the snapshot entirely. */
export const previewProducts = (): InjectedProduct[] => snapshot.products as InjectedProduct[]
