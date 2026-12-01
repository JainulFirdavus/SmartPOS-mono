import type { Tx } from '../../../core'

/** Finds or creates the customer with this phone number (Connect add-on). Returns null for an unusable number. */
export async function upsertCustomer(t: Tx, mid: string, name: string, phoneRaw: string) {
  const phone = phoneRaw.replace(/[^\d+]/g, '').slice(0, 20)
  if (phone.length < 6) return null
  const row = await t.one('INSERT INTO customers (merchant_id, name, phone) VALUES ($1,$2,$3) ON CONFLICT (merchant_id, phone) DO UPDATE SET name = CASE WHEN excluded.name <> \'\' THEN excluded.name ELSE customers.name END RETURNING id', [mid, name.trim().slice(0, 80), phone])
  return row.id as string
}
