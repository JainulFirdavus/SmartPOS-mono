import { db } from '../identity.db'


/** Device counts per plan limit bucket. */
export async function deviceUsage(merchantId: string) {
  const rows = await db.query<{ type: string; n: number }>('SELECT type, count(*)::int AS n FROM devices WHERE merchant_id = $1 AND is_active GROUP BY type', [merchantId])
  const by = Object.fromEntries(rows.map((r) => [r.type, r.n])) as Record<string, number>
  return {
    pos_terminals: (by.POS ?? 0) + (by.MOBILE_POS ?? 0),
    kiosks: by.KIOSK ?? 0,
    kds_screens: (by.KDS ?? 0) + (by.ODS ?? 0),
  }
}
