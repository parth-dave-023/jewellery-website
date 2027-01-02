// Prices in the visitor's own currency.
//
// Every price in Shopify is in the shop's currency (US dollars), and that is what checkout
// charges. The pages show them in the currency of the country the visitor is in, at the
// day's rate. To see another country's, they choose it beside the menu each time they come
// (components/CurrencyPicker.tsx).
//
// Both come from Shopify, so nobody else learns anything about the visitor:
// - the country: Shopify reads it from their internet address and sends it along with the
//   page. Browsers that can't read that ask Shopify for it.
// - the rates: a small file that Shopify brings up to date every day.
// Without a country or a rate, prices simply stay in the shop's currency.
import { useEffect, useState } from 'react'
import { ratesAsked, shopCurrency } from './shopify'

/* ---------------- Countries ---------------- */

/**
 * The currency of every country: a currency, then the countries that use it. Left out, so
 * that prices stay in the shop's currency there: countries under wide trade sanctions.
 */
const USED_IN =
  'AED AE|AFN AF|ALL AL|AMD AM|AOA AO|ARS AR|AUD AU CC CX KI NF NR TV|AWG AW|AZN AZ|BAM BA|BBD BB|BDT BD|BHD BH|' +
  'BIF BI|BMD BM|BND BN|BOB BO|BRL BR|BSD BS|BTN BT|BWP BW|BZD BZ|CAD CA|CDF CD|CHF CH LI|CLP CL|CNY CN|COP CO|' +
  'CRC CR|CVE CV|CZK CZ|DJF DJ|DKK DK FO GL|DOP DO|DZD DZ|EGP EG|ERN ER|ETB ET|' +
  'EUR AD AT AX BE BG BL CY DE EE ES FI FR GF GP GR HR IE IT LT LU LV MC ME MF MQ MT NL PM PT RE SI SK SM VA XK YT|' +
  'FJD FJ|FKP FK|GBP GB GG IM JE|GEL GE|GHS GH|GIP GI|GMD GM|GNF GN|GTQ GT|GYD GY|HKD HK|HNL HN|HTG HT|HUF HU|' +
  'IDR ID|ILS IL PS|INR IN|IQD IQ|ISK IS|JMD JM|JOD JO|JPY JP|KES KE|KGS KG|KHR KH|KMF KM|KRW KR|KWD KW|KYD KY|' +
  'KZT KZ|LAK LA|LBP LB|LKR LK|LRD LR|LSL LS|LYD LY|MAD EH MA|MDL MD|MGA MG|MKD MK|MMK MM|MNT MN|MOP MO|MRU MR|' +
  'MUR MU|MVR MV|MWK MW|MXN MX|MYR MY|MZN MZ|NAD NA|NGN NG|NIO NI|NOK NO SJ|NPR NP|NZD CK NU NZ PN TK|OMR OM|' +
  'PEN PE|PGK PG|PHP PH|PKR PK|PLN PL|PYG PY|QAR QA|RON RO|RSD RS|RWF RW|SAR SA|SBD SB|SCR SC|SDG SD|SEK SE|' +
  'SGD SG|SHP SH|SLE SL|SOS SO|SRD SR|SSP SS|STN ST|SZL SZ|THB TH|TJS TJ|TMT TM|TND TN|TOP TO|TRY TR|TTD TT|' +
  'TWD TW|TZS TZ|UAH UA|UGX UG|USD AS BQ EC FM GU MH MP PA PR PW SV TC TL US VE VG VI ZW|UYU UY|UZS UZ|VND VN|' +
  'VUV VU|WST WS|XAF CF CG CM GA GQ TD|XCD AG AI DM GD KN LC MS VC|XCG CW SX|XOF BF BJ CI GW ML NE SN TG|' +
  'XPF NC PF WF|YER YE|ZAR ZA|ZMW ZM'

const CURRENCY_OF = new Map(
  USED_IN.split('|').flatMap((row) => {
    const [currency, ...countries] = row.split(' ')
    return countries.map((c): [string, string] => [c, currency])
  }),
)

/** What the list shows before anyone types: where most visitors are likely to come from. Typing finds every country. */
const LISTED = (
  'AE AT AU BD BE BH BR CA CH CN CY CZ DE DK EG ES FI FR GB GR HK HU ID IE IL IN IS IT JP KE KR KW LK LU MT MU MX MY ' +
  'NG NL NO NP NZ OM PH PL PT QA RO SA SE SG TH TR TW US VN ZA'
).split(' ')

/** Other words people type for a country. */
const ALSO: Record<string, string> = {
  AE: 'uae dubai',
  CZ: 'czech republic',
  GB: 'uk england scotland wales',
  NL: 'holland',
  TR: 'turkey',
  US: 'usa america',
}

const regionNames = (() => {
  try {
    return new Intl.DisplayNames('en', { type: 'region' })
  } catch {
    return null
  }
})()
/** "India" (or just "IN" in a very old browser). */
const countryName = (country: string): string => regionNames?.of(country) ?? country

const nameParts = (currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'name' }).formatToParts(2)
/** "US dollars", "Indian rupees". */
export const currencyName = (currency: string): string =>
  nameParts(currency).find((p) => p.type === 'currency')?.value ?? currency

export interface Place {
  country: string
  name: string
  currency: string
}

/** Without accents or capitals, so "turkiye" finds Türkiye. */
const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

let everywhere: (Place & { words: string[] })[] = []

/**
 * The countries to choose from, A to Z: the usual ones, or with something typed every country
 * it fits, by name or currency. Then the closest comes first: "uk" is the United Kingdom
 * before Ukraine, "eur" a usual country before the smaller ones.
 */
export const findPlaces = (typed: string, chosen?: string): Place[] => {
  if (!everywhere.length)
    everywhere = [...CURRENCY_OF]
      .map(([country, currency]) => {
        const name = countryName(country)
        const words = plain([name, ALSO[country], currency, currencyName(currency)].join(' ')).split(/[^a-z]+/)
        return { country, name, currency, words }
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'en'))
  const offered = everywhere.filter((p) => rateTo(p.currency) > 0)
  const text = plain(typed).trim()
  if (!text) return offered.filter((p) => p.country === chosen || LISTED.includes(p.country))
  const wanted = text.split(/[^a-z]+/).filter(Boolean)
  const farness = (p: (typeof offered)[number]) =>
    (wanted.every((w) => p.words.includes(w)) ? 0 : plain(p.name).startsWith(text) ? 2 : 4) + (LISTED.includes(p.country) ? 0 : 1)
  return offered
    .filter((p) => wanted.length > 0 && wanted.every((w) => p.words.some((x) => x.startsWith(w))))
    .sort((a, b) => farness(a) - farness(b))
}

/* ---------------- Where the visitor is ---------------- */

const known = (country: unknown): string | undefined =>
  typeof country === 'string' && CURRENCY_OF.has(country) ? country : undefined

/** Shopify sends the country with every page ("server-timing: country;desc="IN""). */
const countryOfPage = (): string | undefined => {
  try {
    const [page] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    return known(page?.serverTiming?.find((t) => t.name === 'country')?.description)
  } catch {
    return undefined
  }
}

/** Shopify's documented way to ask: shopify.dev/docs/storefronts/themes/markets/localization-discovery */
const askCountry = async (): Promise<string | undefined> => {
  try {
    const res = await fetch('/browsing_context_suggestions.json?country[enabled]=true&country[exclude]=ZZ')
    const found = (await res.json()) as { detected_values?: { country?: { handle?: string } } }
    return known(found.detected_values?.country?.handle)
  } catch {
    return undefined
  }
}

/**
 * The country they chose themselves. It holds for this tab while they walk through the shop,
 * whose pages of text load afresh, and no longer: after a reload, or when the shop is opened
 * again, prices are back in the currency of where they are (as asked for on 2 Jan 2027).
 */
const CHOSEN_KEY = 'mj-country-v2'
const readChosen = (): string | undefined => {
  try {
    return known(sessionStorage.getItem(CHOSEN_KEY))
  } catch {
    return undefined
  }
}
const keepChosen = (country?: string): void => {
  try {
    if (country) sessionStorage.setItem(CHOSEN_KEY, country)
    else sessionStorage.removeItem(CHOSEN_KEY)
    localStorage.removeItem('mj-country-v1') // kept for every visit, until 2 Jan 2027
  } catch {
    /* storage blocked: it holds until they leave the page */
  }
}

/** Here by a link in the shop, or by Back; not by a reload, by the address, or in a closed tab opened again. */
const walkedHere = (): boolean => {
  try {
    const [page] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    // A tab opened again looks like Back, but no page of the shop was there just before. Browsers that
    // can't tell count as opened again; they keep most pages for Back just as they were (see 'pageshow').
    const { navigation } = window as { navigation?: { activation?: { from: unknown } } }
    if (page.type === 'back_forward') return !!navigation?.activation?.from
    return page.type === 'navigate' && document.referrer.startsWith(`${location.origin}/`)
  } catch {
    return false
  }
}

/* ---------------- Rates ---------------- */

/** What one unit of each currency is worth in US dollars. */
let rates: Record<string, number> = {}

/** What one unit of the shop's currency is worth in another; 0 while that isn't known. */
const rateTo = (currency: string): number =>
  currency === shopCurrency ? 1 : (rates[shopCurrency] ?? 0) / (rates[currency] || Infinity)

/** The same file at two addresses: Shopify's network (fast, and browsers keep it for a day), then the shop's own. */
const RATE_FILES = ['https://cdn.shopify.com/s/javascripts/currencies.js', '/services/javascripts/currencies.js']

/** Shopify's file is a script: "… rates: {"USD":1.0,"EUR":1.06728, …}, convert: …". Only the numbers are read. */
const readRates = (file: string): boolean => {
  const list = file.match(/rates\s*:\s*\{([^{}]*)\}/)?.[1] ?? ''
  const found: Record<string, number> = {}
  for (const [, currency, worth] of list.matchAll(/([A-Z]{3})"?\s*:\s*([\d.]+(?:e[-+]?\d+)?)/gi))
    if (Number(worth) > 0) found[currency] = Number(worth)
  if (!found[shopCurrency]) return false
  rates = found
  return true
}

const getRates = async (started?: Promise<string>): Promise<void> => {
  if (started && readRates(await started)) return
  for (const address of started ? RATE_FILES.slice(1) : RATE_FILES) {
    const file = await fetch(address).then((r) => (r.ok ? r.text() : ''), () => '')
    if (readRates(file)) return
  }
}

/* ---------------- The currency on show ---------------- */

export interface Money {
  /** The currency prices are shown in, and what one unit of the shop's currency is worth in it. */
  currency: string
  rate: number
  /** The country they chose; none: it goes by where they are. */
  chosen?: Place
  /** The country they are in, if Shopify could tell. */
  here?: Place
}

let here = countryOfPage()
let chosen = walkedHere() ? readChosen() : undefined
keepChosen(chosen)

const placeOf = (country?: string): Place | undefined =>
  country ? { country, name: countryName(country), currency: CURRENCY_OF.get(country)! } : undefined

const work = (): Money => {
  const places = { chosen: placeOf(chosen), here: placeOf(here) }
  const currency = (places.chosen ?? places.here)?.currency ?? shopCurrency
  const rate = rateTo(currency)
  return rate > 0 ? { ...places, currency, rate } : { ...places, currency: shopCurrency, rate: 1 }
}

let money = work()
const watchers = new Set<(m: Money) => void>()
const update = () => {
  money = work()
  watchers.forEach((tell) => tell(money))
}

/** The currency on show. The whole app is drawn again when it changes (see StoreProvider). */
export function useMoney(): Money {
  const [now, setNow] = useState(money)
  useEffect(() => {
    watchers.add(setNow)
    setNow(money)
    return () => void watchers.delete(setNow)
  }, [])
  return now
}

/** Show prices for this country during this visit; without one, for wherever they are ("My location"). */
export const chooseCountry = (country?: string): void => {
  chosen = country
  keepChosen(country)
  update()
}

// Back to a page the browser had kept just as it was: they may have chosen another country since.
window.addEventListener('pageshow', (e) => {
  if (e.persisted) chooseCountry(readChosen())
})

const gotRates = getRates(ratesAsked).then(update)
const gotCountry = here
  ? Promise.resolve()
  : askCountry().then((country) => {
      here = country
      update()
    })

/** True once there are rates, so that other currencies can be shown. */
export const hasRates = (): boolean => !!rates[shopCurrency]
/** Try once more for rates that didn't come (the list does, when it is opened). */
export const retryRates = (): Promise<void> => (hasRates() ? Promise.resolve() : getRates().then(update))

/** Settles once prices can be drawn in their currency, or it is clear that they can't. */
export const moneyReady: Promise<void> = (async () => {
  if (!chosen) await gotCountry
  if (rateTo(CURRENCY_OF.get(chosen ?? here ?? '') ?? shopCurrency) === 0) await gotRates
})()

/* ---------------- Writing amounts ---------------- */

const writers = new Map<string, Intl.NumberFormat>()
/** "$2,165", "$2,165.50", "₹2,02,400", "AED 7,952". */
const write = (n: number, currency: string, english = 'en-US'): string => {
  const amount = Math.round(n * 100) / 100
  const digits = Number.isInteger(amount) ? 0 : 2
  // Rupees are counted in lakhs: 2,02,400.
  const locale = currency === 'INR' ? 'en-IN' : english
  const key = locale + currency + digits
  let writer = writers.get(key)
  if (!writer) {
    writer = new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits })
    writers.set(key, writer)
  }
  return writer.format(amount)
}

const isShops = (): boolean => money.currency === shopCurrency

/** A price in the currency on show. A converted one is rounded to whole units and four figures: a day's rate is no more exact. */
const converted = (price: number): number => {
  if (isShops() || !(price > 0)) return price
  const exact = price * money.rate
  const step = Math.max(1, 10 ** (Math.floor(Math.log10(exact)) - 3))
  return Math.max(1, Math.round(exact / step)) * step
}

/** One price from Shopify, as the pages write it. */
export const formatPrice = (price: number): string => write(converted(price), money.currency)

/** Several pieces together: the prices as shown, added up, so the total is always the sum of what they see. */
export const formatSum = (lines: { price: number; qty: number }[]): string =>
  write(lines.reduce((sum, l) => sum + converted(l.price) * l.qty, 0), money.currency)

/** An amount that already is in the currency on show. */
export const formatAmount = (amount: number): string => write(amount, money.currency)

/** What one unit of the shop's currency is worth in the currency on show. */
export const rateNow = (): number => money.rate

/** What checkout charges, when the page shows another currency: "US$2,165". */
export const chargedPrice = (price: number): string | null =>
  price > 0 && !isShops() ? write(price, shopCurrency, 'en-GB') : null

/** The currency on show in words, when it isn't the shop's: "Indian rupees". */
export const foreignCurrency = (): string | null => (isShops() ? null : currencyName(money.currency))
