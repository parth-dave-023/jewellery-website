// Messages to the shop, sent with the contact form (src/components/ContactForm.tsx).
//
// Shopify takes the filled-in form and emails it to the shop's own address, the one under
// Settings > Notifications > Sender email in Shopify admin. That address is never shown on
// the site or written into its pages: customers only ever see the form.
import { isShopify } from './shopify'

/* ---------------- What the customer has written ---------------- */

export interface Draft {
  name: string
  email: string
  phone: string
  body: string
  /** The piece the message is about (its Shopify handle), when it was started from one. */
  piece?: string
  /** How the message named that piece and the choices made for it. */
  about?: string
}

const DRAFT_KEY = 'mj-message'
const EMPTY: Draft = { name: '', email: '', phone: '', body: '' }

// Kept for this browser tab until it is sent, so closing the window, opening another page
// or a failed send never loses what someone wrote.
let draft: Draft = (() => {
  try {
    return { ...EMPTY, ...(JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}') as Partial<Draft>) }
  } catch {
    return EMPTY
  }
})()

export const readDraft = (): Draft => draft

export const keepDraft = (change: Partial<Draft>): void => {
  draft = { ...draft, ...change }
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
  } catch {
    /* storage is switched off: it is kept until the page closes */
  }
}

/* ---------------- Sending it ---------------- */

interface ShopifyCaptcha {
  /** Gets the check ready for a form, then calls back. After that, form.submit() runs the check first. */
  protect?: (form: HTMLFormElement, ready: () => void) => void
}

/** Shopify's spam check (hCaptcha). Shopify adds it to every page while it is on in Shopify admin. */
export const spamCheck = (): ShopifyCaptcha['protect'] =>
  (window as Window & { Shopify?: { captcha?: ShopifyCaptcha } }).Shopify?.captcha?.protect

/**
 * sent:    Shopify has taken the message.
 * check:   Shopify wants to be sure a person wrote it, on a page of its own.
 * refused: Shopify did not take it.
 */
export type Outcome = 'sent' | 'check' | 'refused'

/** How long to wait for Shopify's answer. */
const PATIENCE = 25_000

/** Hands the form to Shopify without leaving the page. Throws when there is no answer at all. */
export async function deliver(form: HTMLFormElement): Promise<Outcome> {
  if (import.meta.env.DEV && !isShopify) {
    await new Promise((done) => setTimeout(done, 700)) // local previews: nothing is sent
    return 'sent'
  }
  const fields = new URLSearchParams()
  new FormData(form).forEach((value, name) => {
    // What was left empty stays out of the email.
    if (typeof value === 'string' && value.trim()) fields.append(name, value)
  })
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), PATIENCE)
  try {
    const answer = await fetch('/contact', { method: 'POST', body: fields, signal: stop.signal })
    // Shopify's answer is where it sends the browser next.
    const next = new URL(answer.url)
    if (next.searchParams.get('contact_posted') === 'true') return 'sent'
    if (next.pathname.startsWith('/challenge')) return 'check'
    if (!answer.ok) throw new Error(`Shopify answered ${answer.status}`)
    return 'refused'
  } finally {
    clearTimeout(timer)
    stop.abort() // the page it leads to isn't needed
  }
}

/**
 * True when this page was opened by Shopify after it took a message the ordinary way (a
 * page load, after its own check). The mark is then dropped from the address, so
 * reloading or sharing the page doesn't thank someone twice.
 */
export const cameBackSent: boolean = (() => {
  if (typeof window === 'undefined') return false
  const url = new URL(window.location.href)
  if (url.searchParams.get('contact_posted') !== 'true') return false
  url.searchParams.delete('contact_posted')
  if (url.hash === '#contact_form') url.hash = ''
  window.history.replaceState(window.history.state, '', url)
  return true
})()
