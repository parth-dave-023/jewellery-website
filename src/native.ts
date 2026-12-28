// Shopify's own content pages (policies, and pages written in Shopify admin) are
// handed to the app by the theme inside <template id="mj-native">. When one is
// present the app shows that page between its header and footer instead of the
// shop.
const tpl = typeof document !== 'undefined' ? (document.getElementById('mj-native') as HTMLTemplateElement | null) : null

export const nativeHtml: string | null = tpl ? tpl.innerHTML : null

/** On the shop's contact page: whatever text that page has in Shopify admin (often none). The app adds the form. */
export const contactPageText: string | null =
  tpl?.dataset.page === 'contact' ? (tpl.content.querySelector('.rte')?.innerHTML.trim() ?? '') : null
