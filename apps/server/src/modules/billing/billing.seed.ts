import { DEFAULT_ADDONS, DEFAULT_PLANS } from '@rp/shared'
import { db } from './billing.db'

/** Adds the default plans and add-ons (existing rows are left alone, so super admin edits stay).
 */
export async function seedCatalog() {
  for (const p of DEFAULT_PLANS) {
    await db.query(
      'INSERT INTO plans (code, name, tagline, monthly_price, yearly_price, currency, features, limits, highlight, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (code) DO NOTHING',
      [p.code, p.name, p.tagline, p.monthlyPrice, p.yearlyPrice, p.currency, p.features, JSON.stringify(p.limits), p.highlight, p.sortOrder],
    )
  }
  for (const a of DEFAULT_ADDONS) {
    await db.query(
      'INSERT INTO addons (code, name, description, monthly_price, currency, features, limits_delta, per_unit, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (code) DO NOTHING',
      [a.code, a.name, a.description, a.monthlyPrice, a.currency, a.features, JSON.stringify(a.limitsDelta), a.perUnit, a.sortOrder],
    )
  }
}
