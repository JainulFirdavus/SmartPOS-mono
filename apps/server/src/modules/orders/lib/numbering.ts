import type { Channel } from '@rp/shared'
import { localDate, type Tx } from '../../../core'

/** Daily counters: order numbers (A001, Q002, K003 ...) and invoice numbers. */
export async function nextNumber(t: Tx, mid: string, key: string) {
  const row = await t.one<{ seq: number }>('INSERT INTO counters (merchant_id, key, seq) VALUES ($1,$2,1) ON CONFLICT (merchant_id, key) DO UPDATE SET seq = counters.seq + 1 RETURNING seq', [mid, key])
  return row.seq
}

const PREFIX: Record<Channel, string> = { POS: 'A', QR: 'Q', KIOSK: 'K', MOBILE: 'M' }

export async function nextOrderNumber(t: Tx, mid: string, channel: Channel, tz: string) {
  const day = localDate(tz).replace(/-/g, '')
  const seq = await nextNumber(t, mid, `order-${day}`)
  return `${PREFIX[channel]}${String(seq).padStart(3, '0')}`
}

export async function nextInvoiceNumber(t: Tx, mid: string, tz: string) {
  const day = localDate(tz).replace(/-/g, '')
  const seq = await nextNumber(t, mid, `inv-${day}`)
  return `INV-${day}-${String(seq).padStart(4, '0')}`
}
