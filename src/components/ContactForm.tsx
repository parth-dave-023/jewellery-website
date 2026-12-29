import { useEffect, useId, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react'
import { cameBackSent, deliver, keepDraft, readDraft, spamCheck, type Draft } from '../contact'
import { foreignCurrency } from '../currency'
import { PRODUCTS, canHover, described, displayName, linkTo, sized, specLine, type Product, type Variant } from '../data/products'
import { contactPageText } from '../native'
import { shopInfo } from '../shopify'
import { scrollToSection, useStore, type ContactWindowState } from '../store'
import { CloseIcon, SentIcon } from './Icons'

/**
 * The shop's contact form. One form, in three places: the Ask us panel on the home page,
 * the contact page (the same panel), and the window that "Contact us" and "Ask for the
 * price" open. How a message is sent, and where to: src/contact.ts.
 */

type Field = 'name' | 'email' | 'phone' | 'body'
type Problems = Partial<Record<Field, string>>

/** What still has to be filled in or looks wrong. The phone number is up to them. */
const problemsIn = (d: Draft): Problems => {
  const p: Problems = {}
  if (!d.name.trim()) p.name = 'Please add your name'
  if (!d.email.trim()) p.email = 'Please add your email'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(d.email.trim())) p.email = 'Please check this email'
  if (!d.body.trim()) p.body = 'Please add a message'
  return p
}

const REFUSED = 'Your message wasn’t sent. Please check your email address and try again.'
const NO_ANSWER = 'We couldn’t confirm that your message was sent. Please check your connection and try again.'
const STUCK = 'This is taking longer than usual. Please press Send message again.'

interface Props {
  /** The piece they are asking about, if any. */
  piece?: Product
  /** The option they chose for it (14K), if it comes in several. */
  variant?: Variant
  /** The ring size or length they chose for it, if they did. */
  fit?: string
  /** The button's look: light on the terracotta panel. */
  light?: boolean
  /** Shown above the form, and gone once the message is sent. */
  head?: ReactNode
  /** Start on "Message sent" (see cameBackSent). */
  alreadySent?: boolean
  /** Start with this note under the fields: what became of a message sent just before the window closed. */
  note?: string
  /** Set in the window: the button that closes it once the message is sent. */
  onClose?: () => void
}

export default function ContactForm({ piece, variant, fit, light, head, alreadySent, note, onClose }: Props) {
  const [sentBy, setSentBy] = useState<Draft | null>(() => (alreadySent ? readDraft() : null))
  const [another, setAnother] = useState(false)
  const thanks = useRef<HTMLDivElement>(null)

  // Once it is sent the message itself is let go; their name and address stay for another one.
  useEffect(() => {
    if (!sentBy) return
    keepDraft({ body: '' })
    thanks.current!.focus({ preventScroll: true })
    // The form was taller than this: its place may have been scrolled out of view.
    thanks.current!.scrollIntoView({ block: 'nearest' })
  }, [sentBy])

  const writeAnother = () => {
    setAnother(true)
    setSentBy(null)
  }

  if (!sentBy)
    return (
      <>
        {head}
        <Fields piece={piece} variant={variant} fit={fit} light={light} note={note} another={another} onSent={setSentBy} />
      </>
    )

  const firstName = sentBy.name.trim().split(/\s+/)[0]
  return (
    <div className="cf-sent" ref={thanks} tabIndex={-1} role="status">
      <SentIcon />
      <h3>Message sent</h3>
      <p>
        Thank you{firstName && `, ${firstName}`}. We have your message and will reply{' '}
        {sentBy.email ? (
          <>
            to <span className="cf-sent-to">{sentBy.email.trim()}</span>.
          </>
        ) : (
          'by email.'
        )}
      </p>
      {onClose ? (
        <button className="btn-ink" onClick={onClose}>
          Back to the shop
        </button>
      ) : (
        <button className="text-link" onClick={writeAnother}>
          Write another message
        </button>
      )}
    </div>
  )
}

/**
 * Where a message is once Send is pressed:
 * checking: Shopify's spam check is looking at it (usually a second, or a small puzzle).
 * late:     the check is taking long. They can press again, or still finish its puzzle.
 * sending:  it is on its way to Shopify.
 */
type Stage = 'idle' | 'checking' | 'late' | 'sending'

const fieldOf = (form: HTMLFormElement, k: Field) => form.elements.namedItem(`contact[${k}]`) as HTMLInputElement

const read = (form: HTMLFormElement): Draft => ({
  name: fieldOf(form, 'name').value,
  email: fieldOf(form, 'email').value,
  phone: fieldOf(form, 'phone').value,
  body: fieldOf(form, 'body').value,
})

interface FieldsProps extends Pick<Props, 'piece' | 'variant' | 'fit' | 'light' | 'note'> {
  /** They pressed "Write another message": the cursor goes straight to it. */
  another: boolean
  onSent: (by: Draft) => void
}

function Fields({ piece, variant, fit, light, note, another, onSent }: FieldsProps) {
  const { dispatch } = useStore()
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  const stage = useRef<Stage>('idle')
  const timers = useRef<number[]>([])
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState<Problems>({})
  const [failed, setFailed] = useState<string | null>(note ?? null)
  const about = piece && described(piece, fit, variant)
  const [start] = useState(() => {
    const d = readDraft()
    // What they wrote about one piece doesn't turn up under another. Under the same one it
    // names the metal and size as they are chosen now.
    if (d.body && d.piece === piece?.handle) return { ...d, body: d.about && about ? d.body.replace(d.about, () => about) : d.body }
    const currency = foreignCurrency()
    const price = `price${currency ? ` in ${currency}` : ''}`
    return { ...d, body: about ? `Please tell me the ${price} of the ${about}.` : '' }
  })

  const go = (to: Stage, say: string | null = null) => {
    timers.current.forEach(clearTimeout)
    stage.current = to
    setBusy(to === 'checking' || to === 'sending')
    setFailed(say)
  }

  const send = async (el: HTMLFormElement) => {
    if (stage.current !== 'checking' && stage.current !== 'late') return
    go('sending')
    const by = read(el)
    const outcome = await deliver(el).catch(() => null)
    // Shopify wants a closer look: hand the form over the ordinary way. Shopify shows its
    // own page, and brings them back here once the message is sent (cameBackSent).
    if (outcome === 'check' && el.isConnected) return HTMLFormElement.prototype.submit.call(el)
    const say = outcome === 'sent' ? undefined : outcome === 'refused' ? REFUSED : NO_ANSWER
    // They closed the window or moved on in the meantime: they still hear how it went.
    if (!el.isConnected) return dispatch({ type: 'openContact', piece: piece?.id, variantId: variant?.id, fit, sent: !say, note: say })
    if (say) go('idle', say)
    else onSent(by)
  }

  useEffect(() => {
    const el = form.current!
    // Shopify's spam check takes hold of the form as soon as someone starts filling it in, and
    // calls the form's own submit() once it is happy with them. So this is what sending means:
    el.submit = () => void send(el)
    if (another) fieldOf(el, 'body').focus({ preventScroll: true })
    // Back button after Shopify's own page: the form is as they left it, ready to send again.
    const onShow = (e: PageTransitionEvent) => e.persisted && go('idle')
    window.addEventListener('pageshow', onShow)
    return () => {
      window.removeEventListener('pageshow', onShow)
      // Closed while the check was still looking: the check ends with the form, the message goes.
      if (stage.current === 'checking') void send(el)
      else if (stage.current === 'late') go('idle')
    }
  }, [])

  const onSubmit = (e: FormEvent) => {
    const el = form.current!
    e.preventDefault()
    e.nativeEvent.stopImmediatePropagation()
    if (stage.current === 'checking' || stage.current === 'sending') return
    const found = problemsIn(read(el))
    setProblems(found)
    setFailed(null)
    const first = (['name', 'email', 'body'] as const).find((k) => found[k])
    if (first) {
      fieldOf(el, first).focus()
      return
    }
    go('checking')
    const protect = spamCheck()
    if (!protect) return void send(el)
    timers.current = [
      // Some browsers block hCaptcha, and then it never takes hold of the form. Shopify gets the
      // message without it and decides by itself, if need be on a page of its own.
      window.setTimeout(() => el.dataset.hcaptchaBound || void send(el), 8_000),
      // The check says nothing when its puzzle is closed.
      window.setTimeout(() => go('late', STUCK), 20_000),
    ]
    protect(el, () => el.submit())
  }

  const change = (k: Field) => (e: FormEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    keepDraft(k === 'body' ? { body: e.currentTarget.value, piece: piece?.handle, about } : { [k]: e.currentTarget.value })
    if (problems[k]) setProblems({ ...problems, [k]: undefined })
  }

  const top = (k: Field, label: string, optional?: boolean) => (
    <span className="cf-top">
      <label htmlFor={`${id}${k}`}>
        {label}
        {optional && <span className="cf-optional"> (optional)</span>}
      </label>
      <span className="cf-wrong" id={`${id}${k}-wrong`} role="alert">
        {problems[k]}
      </span>
    </span>
  )
  const field = (k: Field) => ({
    id: `${id}${k}`,
    name: `contact[${k}]`,
    defaultValue: start[k],
    onInput: change(k),
    'aria-invalid': !!problems[k],
    'aria-describedby': problems[k] ? `${id}${k}-wrong` : undefined,
  })

  return (
    <div className="cf">
      <form
        ref={form}
        method="post"
        action="/contact#contact_form"
        acceptCharset="UTF-8"
        noValidate
        aria-label="Write to us"
        onSubmit={onSubmit}
      >
        <input type="hidden" name="form_type" value="contact" />
        <input type="hidden" name="utf8" value="✓" />
        {/* For the shop's email: which piece it is, exactly, whatever they change in the message. */}
        {piece && <input type="hidden" name="contact[piece]" value={described(piece, undefined, variant)} />}
        {piece && fit && <input type="hidden" name="contact[size]" value={fit} />}
        {piece && <input type="hidden" name="contact[link]" value={window.location.origin + linkTo(piece, variant)} />}

        <div className="cf-fields">
          <div className="cf-field">
            {top('name', 'Name')}
            <input type="text" autoComplete="name" maxLength={100} required {...field('name')} />
          </div>
          <div className="cf-field">
            {top('email', 'Email')}
            <input type="email" autoComplete="email" maxLength={200} required {...field('email')} />
          </div>
          <div className="cf-field">
            {top('phone', 'Phone', true)}
            <input type="tel" autoComplete="tel" maxLength={40} {...field('phone')} />
          </div>
          <div className="cf-field cf-message">
            {top('body', 'Message')}
            <textarea maxLength={4000} required {...field('body')} />
          </div>
        </div>

        {failed && (
          <p className="cf-failed" role="alert">
            {failed}
          </p>
        )}

        <div className="cf-foot">
          <button type="submit" className={light ? 'btn-light' : 'btn-ink'} aria-disabled={busy}>
            {busy ? 'Sending…' : 'Send message'}
          </button>
          {spamCheck() && (
            // Said here, so that hCaptcha's own badge doesn't float over the page.
            <p className="cf-note" data-spam-detection-disclaimer="">
              This site is protected by hCaptcha and the hCaptcha{' '}
              <a href="https://hcaptcha.com/privacy" target="_blank" rel="noopener">
                Privacy Policy
              </a>{' '}
              and{' '}
              <a href="https://hcaptcha.com/terms" target="_blank" rel="noopener">
                Terms of Service
              </a>{' '}
              apply.
            </p>
          )}
        </div>
      </form>
    </div>
  )
}

/**
 * For every "Contact us" link: opens the window where they are. On the contact page the form
 * is already there, so it goes to it. (Opened in a new tab, or before the app has loaded,
 * it is an ordinary link to the contact page.)
 */
export function useContactLink() {
  const { dispatch } = useStore()
  return {
    href: shopInfo.contactPage,
    onClick: (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      if (contactPageText !== null) scrollToSection('contact')
      else dispatch({ type: 'openContact' })
    },
  }
}

export function ContactWindow() {
  const { state } = useStore()
  return state.contact ? <OpenWindow key={JSON.stringify(state.contact)} {...state.contact} /> : null
}

function OpenWindow({ piece: pieceId, variantId, fit, sent, note }: ContactWindowState) {
  const { dispatch } = useStore()
  const box = useRef<HTMLDivElement>(null)
  const pressedOutside = useRef(false)
  const piece = pieceId ? PRODUCTS.find((p) => p.id === pieceId) : undefined
  const variant = piece?.variants?.find((v) => v.id === variantId)
  const close = () => dispatch({ type: 'closeContact' })

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    // With a mouse and keyboard they can start typing at once. On a touch screen that would
    // bring the keyboard up over the window before they have seen it.
    const next = [...box.current!.querySelectorAll<HTMLInputElement>('input[required], textarea')].find((f) => !f.value)
    if (!sent) (canHover && next ? next : box.current!).focus({ preventScroll: true })

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return close()
      if (e.key !== 'Tab') return
      // Tab goes round inside the window.
      const stops = [...box.current!.querySelectorAll<HTMLElement>('a[href], button, input:not([type="hidden"]), textarea')]
      const at = stops.indexOf(document.activeElement as HTMLElement)
      const wrap = e.shiftKey ? at <= 0 : at === stops.length - 1
      if (wrap || !box.current!.contains(document.activeElement)) {
        e.preventDefault()
        stops[e.shiftKey ? stops.length - 1 : 0].focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      opener?.focus({ preventScroll: true })
    }
  }, [])

  return (
    <div
      className="overlay"
      // Only a press that starts and ends outside closes it, not a text selection that ends there.
      onPointerDown={(e) => (pressedOutside.current = e.target === e.currentTarget)}
      onClick={(e) => e.target === e.currentTarget && pressedOutside.current && close()}
    >
      <div className="contact-window rise" ref={box} role="dialog" aria-modal="true" aria-label="Contact us" tabIndex={-1}>
        <button className="icon-btn cw-close" aria-label="Close" onClick={close}>
          <CloseIcon />
        </button>
        <ContactForm
          piece={piece}
          variant={variant}
          fit={fit}
          alreadySent={sent}
          note={note}
          onClose={close}
          head={
            <div className={`cw-head ${piece?.images[0] ? 'with-photo' : ''}`}>
              {piece?.images[0] && <img src={sized(piece.images[0], 200)} alt="" width={72} height={72} />}
              <div>
                <span className="eyebrow">{piece ? 'ASK FOR THE PRICE' : 'CONTACT US'}</span>
                <h2>{piece ? displayName(piece) : 'Write to us'}</h2>
                {piece && <p className="cw-spec">{[specLine(piece, variant), fit].filter(Boolean).join(' · ')}</p>}
              </div>
            </div>
          }
        />
      </div>
    </div>
  )
}

/** The contact page's own form says "Message sent" when Shopify brings someone back to it. */
export const sentOnContactPage: boolean = cameBackSent && contactPageText !== null
