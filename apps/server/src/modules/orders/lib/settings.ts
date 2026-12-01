import { notFound, toCamel } from '../../../core'
import { db } from '../orders.db'
import type { Settings } from '../orders.types'

export async function getSettings(mid: string): Promise<Settings> {
  const s = await db.maybeOne<Settings>('SELECT * FROM settings WHERE merchant_id = $1', [mid])
  if (!s) throw notFound('Restaurant settings missing')
  return s
}

/** Settings for API responses (camelCase, without internal columns). */
export function settingsOut(s: Record<string, any>) {
  const { merchant_id, updated_at, ...rest } = s
  return toCamel(rest)
}
