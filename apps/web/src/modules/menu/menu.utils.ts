'use client'

import type { MenuItem } from './types'

export function categorySymbol(name: string) {
  const value = name.toLowerCase()
  if (/drink|beverage|coffee|tea|juice|minum|jus/.test(value)) return '🧋'
  if (/roti|bread|naan|tosai/.test(value)) return '🫓'
  if (/dessert|sweet|cake/.test(value)) return '🍰'
  if (/side|snack|starter/.test(value)) return '🍢'
  if (/rice|nasi|set|meal/.test(value)) return '🍛'
  return '🍽️'
}

export function pricing(item: MenuItem) {
  const original = Number(item.price)
  const discount = Math.max(0, Math.min(100, Number(item.discountPercent) || 0))
  const applyDiscount = (amount: number) => (discount ? Math.round(amount * (100 - discount)) / 100 : amount)
  const sale = applyDiscount(original)
  const originalMax = item.priceMax != null && Number(item.priceMax) > original ? Number(item.priceMax) : null
  const saleMax = originalMax == null ? null : applyDiscount(originalMax)
  return { original, discount, sale, originalMax, saleMax }
}

export const PRICE_UNIT_LABEL: Record<string, string> = { SET: 'set', PIECE: 'pc' }

export const FLAG_TAGS = new Set(['popular', 'spicy', 'vegetarian', 'veg', 'chef special', "chef's special"])
