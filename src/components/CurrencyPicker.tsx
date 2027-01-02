import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { chooseCountry, currencyName, findPlaces, hasRates, retryRates, type Place } from '../currency'
import { canHover } from '../data/products'
import { shopCurrency } from '../shopify'
import { useStore } from '../store'
import { ChevronIcon, PinIcon } from './Icons'

/**
 * The currency beside the menu: a small button with the one on show, and under it the list
 * of countries. It always starts with the country the visitor is in ("My location"); one they
 * pick holds until they reload or open the shop again. How prices are converted: src/currency.ts.
 *
 * The button is part of the pre-written header (see Header.tsx), where it stands without
 * its letters: which currency it is, only the app knows.
 */
export default function CurrencyPicker() {
  const { money } = useStore()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    if (!open) return
    void retryRates()
    const onPress = (e: PointerEvent) => !box.current!.contains(e.target as Node) && setOpen(false)
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('pointerdown', onPress)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPress)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const close = () => {
    setOpen(false)
    button.current!.focus({ preventScroll: true })
  }
  const place = money.chosen ?? money.here

  return (
    <div
      className="cur"
      ref={box}
      // Tab leads out of the list: it closes behind them.
      onBlur={(e) => e.relatedTarget && !box.current!.contains(e.relatedTarget as Node) && setOpen(false)}
    >
      <button
        className="cur-btn"
        aria-label={`Country and currency: ${place ? `${place.name}, ` : ''}${money.currency}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        ref={button}
        onClick={() => setOpen(!open)}
      >
        <span className="cur-code">{money.currency}</span>
        <ChevronIcon />
      </button>
      {open && (
        <CountryList
          onPick={(country) => {
            chooseCountry(country)
            close()
          }}
        />
      )}
    </div>
  )
}

function CountryList({ onPick }: { onPick: (country?: string) => void }) {
  const { money } = useStore()
  const [typed, setTyped] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const places = findPlaces(typed, money.chosen?.country)
  const note = !hasRates()
    ? `Other currencies can’t be shown just now. Prices are in ${currencyName(shopCurrency)}.`
    : !typed.trim()
      ? 'Type above to find any other country'
      : places.length === 0 && `No country found for “${typed.trim()}”`

  useLayoutEffect(() => {
    // With a mouse and keyboard they can type at once; on a touch screen that would bring the keyboard up over the list.
    if (canHover) box.current!.querySelector('input')!.focus({ preventScroll: true })
    // The country they chose before is in view.
    const now = list.current!.querySelector<HTMLElement>('[aria-current]')
    if (now) list.current!.scrollTop = now.offsetTop - list.current!.clientHeight / 2 + now.offsetHeight / 2
  }, [])

  /** The up and down keys go through the rows; Enter after typing takes the first one. */
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
      e.preventDefault()
      const [first] = e.target.value.trim() ? findPlaces(e.target.value) : []
      return first && onPick(first.country)
    }
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const stops = [...box.current!.querySelectorAll<HTMLElement>('input, .cur-row')]
    stops[Math.min(stops.length - 1, Math.max(0, stops.indexOf(document.activeElement as HTMLElement) + step))].focus()
  }

  const row = (p: Place) => (
    <button
      key={p.country}
      className="cur-row"
      aria-current={p.country === money.chosen?.country ? 'true' : undefined}
      onClick={() => onPick(p.country)}
    >
      <span>{p.name}</span>
      <span className="cur-row-code">{p.currency}</span>
    </button>
  )

  return (
    <div className="cur-panel" ref={box} role="dialog" aria-label="Country and currency" onKeyDown={onKey}>
      <input
        className="cur-find"
        type="search"
        value={typed}
        onChange={(e) => {
          setTyped(e.target.value)
          list.current!.scrollTop = 0
        }}
        placeholder="Find a country or currency"
        aria-label="Find a country or currency"
        autoComplete="off"
        spellCheck={false}
      />
      <button className="cur-row cur-auto" aria-current={money.chosen ? undefined : 'true'} onClick={() => onPick()}>
        <PinIcon />
        <span>My location{money.here && <span className="cur-here"> · {money.here.name}</span>}</span>
        <span className="cur-row-code">{(hasRates() && money.here?.currency) || shopCurrency}</span>
      </button>
      <div className="cur-rows" ref={list}>
        {hasRates() && places.map(row)}
        {note && <p className="cur-note">{note}</p>}
      </div>
    </div>
  )
}
