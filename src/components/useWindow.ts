import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

/** Tells a page that Back was pressed to close something: only in Chrome and its relatives so far. */
const BackButton = (window as { CloseWatcher?: new () => { onclose: (() => void) | null; destroy(): void } }).CloseWatcher

/** Everything the Tab key stops at. */
const STOPS = 'a[href], button:not(:disabled), input:not([type="hidden"]), select, textarea, [tabindex="0"]'

/**
 * What every window on the site does: it takes the focus when it opens and gives it back
 * when it closes, and Tab goes round inside it. Escape closes it, and so does the Back button
 * of an Android phone, instead of leaving the shop. While another window lies over it
 * (`behind`) its keys are off; afterwards the focus is back where it was.
 */
export function useWindow(box: RefObject<HTMLElement | null>, close: () => void, behind = false) {
  const now = useRef({ close, behind })
  now.current = { close, behind }
  const last = useRef<HTMLElement | null>(null)
  const before = useRef(document.activeElement)

  // As part of the tap that opens it: its keys work from the first moment.
  useLayoutEffect(() => {
    const el = box.current!
    // A field in the window may have taken the focus already.
    const inside = el.contains(document.activeElement)
    const opener = (inside ? before.current : document.activeElement) as HTMLElement | null
    if (!inside) el.focus({ preventScroll: true })
    const onFocus = (e: FocusEvent) => {
      last.current = e.target as HTMLElement
    }
    const onKey = (e: KeyboardEvent) => {
      if (now.current.behind) return
      if (e.key === 'Escape') {
        e.preventDefault()
        return now.current.close()
      }
      if (e.key !== 'Tab') return
      const stops = [...el.querySelectorAll<HTMLElement>(STOPS)].filter((s) => s.getClientRects().length > 0)
      const at = stops.indexOf(document.activeElement as HTMLElement)
      if (e.shiftKey ? at <= 0 : at === stops.length - 1 || !el.contains(document.activeElement)) {
        e.preventDefault()
        stops[e.shiftKey ? stops.length - 1 : 0]?.focus()
      }
    }
    el.addEventListener('focusin', onFocus)
    window.addEventListener('keydown', onKey)
    const back = BackButton && new BackButton()
    if (back) back.onclose = () => now.current.close()
    return () => {
      back?.destroy()
      el.removeEventListener('focusin', onFocus)
      window.removeEventListener('keydown', onKey)
      opener?.focus({ preventScroll: true })
    }
  }, [])

  const was = useRef(behind)
  useEffect(() => {
    if (was.current && !behind) (last.current?.isConnected ? last.current : box.current)?.focus({ preventScroll: true })
    was.current = behind
  }, [behind])
}
