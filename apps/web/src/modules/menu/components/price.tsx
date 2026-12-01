'use client'

import type { MenuItem } from '../types'
import { PRICE_UNIT_LABEL, pricing } from '../menu.utils'

export type Money = (amount: number) => string

/** Price as shown on a dish: sale price (or range), unit, and the struck-out original when discounted. */
export function PriceText({ item, money }: { item: MenuItem; money: Money }) {
  const { sale, saleMax, original, originalMax, discount } = pricing(item)
  const plain = (amount: number) => amount.toFixed(2)
  const unit = PRICE_UNIT_LABEL[item.priceUnit || '']
  return <>
    <span className="mb-price-value">{money(sale)}{saleMax != null && <>–{plain(saleMax)}</>}{unit && <small className="mb-price-unit"> / {unit}</small>}</span>
    {discount > 0 && <del>{money(original)}{originalMax != null && <>–{plain(originalMax)}</>}</del>}
  </>
}

/** The price as a screen reader should say it. */
export function spokenPrice(item: MenuItem, money: Money) {
  const { sale, saleMax } = pricing(item)
  const unit = item.priceUnit === 'SET' ? ' per set' : item.priceUnit === 'PIECE' ? ' per piece' : ''
  return `${money(sale)}${saleMax != null ? ` to ${money(saleMax)}` : ''}${unit}`
}
