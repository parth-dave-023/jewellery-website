import { formatAmount, formatPrice } from '../currency'
import { PRICE_CAP, priceScale } from '../data/products'
import { useStore } from '../store'

/** The most a piece may cost, in the currency on show: in the filters beside the pieces and in "Discover". */
export default function PriceSlider({ label }: { label: string }) {
  const { state, dispatch, money } = useStore()
  const { min, max, step } = priceScale()
  const limit = state.filters.priceMax
  const open = limit >= PRICE_CAP
  const readout = `Up to ${open ? formatAmount(max) : formatPrice(limit)}`

  return (
    <>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={open ? max : limit * money.rate}
        onChange={(e) => {
          const v = +e.target.value
          dispatch({ type: 'setPrice', value: v >= max ? PRICE_CAP : v / money.rate })
        }}
        aria-label={label}
        aria-valuetext={readout}
      />
      <div className="price-readout">{readout}</div>
    </>
  )
}
