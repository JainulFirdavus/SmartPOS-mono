import { type Channel, round2 } from '@rp/shared'
import { badRequest } from '../../../core'
import { releaseStock, reserveStock, resolveLines } from '../../catalog/catalog.api'
import type { LineInput, OrderLine } from '../orders.types'

/** Prices lines through the catalog; POS staff may also add custom (open-price) lines. */
export async function priceOrderLines(mid: string, channel: Channel, lines: LineInput[], allowCustom: boolean): Promise<OrderLine[]> {
  if (!lines.length) throw badRequest('The order is empty')
  const catalogLines = lines.filter((l) => !l.custom)
  const customLines = lines.filter((l) => l.custom)
  if (customLines.length && !allowCustom) throw badRequest('Custom items are only allowed on the POS')
  const resolved = catalogLines.length
    ? (await resolveLines({ merchantId: mid, channel, lines: catalogLines.map((l) => ({ itemId: l.itemId!, qty: l.qty, modifierIds: l.modifierIds ?? [], note: l.note ?? null })) })).lines.map((l): OrderLine => ({ ...l, custom: false }))
    : []
  for (const c of customLines) {
    const name = String(c.name ?? '').trim()
    const price = Number(c.price)
    if (!name || name.length > 80 || !(price > 0) || price > 1_000_000) throw badRequest('Custom items need a name and a price')
    resolved.push({ itemId: null, name, categoryId: null, qty: c.qty, basePrice: round2(price), unitPrice: round2(price), modifiers: [], total: round2(price * c.qty), cost: 0, station: 'kitchen', trackStock: false, note: c.note ?? null, custom: true })
  }
  return resolved
}

const stockOf = (lines: { itemId: string | null; qty: number; trackStock: boolean }[]) => lines.filter((l) => l.itemId && l.trackStock && l.qty > 0).map((l) => ({ itemId: l.itemId!, qty: l.qty }))

export async function takeStock(mid: string, lines: { itemId: string | null; qty: number; trackStock: boolean }[]) {
  const s = stockOf(lines)
  if (s.length) await reserveStock({ merchantId: mid, lines: s })
}
export async function returnStock(mid: string, lines: { itemId: string | null; qty: number; trackStock: boolean }[]) {
  const s = stockOf(lines)
  if (s.length) await releaseStock({ merchantId: mid, lines: s }).catch((e) => console.error('[orders] stock release failed', e.message))
}
