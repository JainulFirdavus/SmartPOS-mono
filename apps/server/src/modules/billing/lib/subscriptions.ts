import { round2 } from '@rp/shared'
import { badRequest, publish, rooms, toCamel } from '../../../core'
import { db } from '../billing.db'
import type { AddonRow, PlanRow, SubRow } from '../billing.types'

/** Monthly price of a subscription including add-ons (yearly plans are divided by 12). */
export async function monthlyValue(sub: SubRow) {
  const plan = await db.one<PlanRow>('SELECT * FROM plans WHERE code = $1', [sub.plan_code])
  const base = sub.custom_price ?? (sub.cycle === 'yearly' ? plan.yearly_price / 12 : plan.monthly_price)
  const addons = await db.query<{ total: number }>('SELECT COALESCE(sum(a.monthly_price * sa.quantity), 0) AS total FROM subscription_addons sa JOIN addons a ON a.code = sa.addon_code WHERE sa.merchant_id = $1', [sub.merchant_id])
  return round2(Number(base) + Number(addons[0]?.total ?? 0))
}

export async function subscriptionChanged(mid: string, reason: string) {
  await publish('subscription.changed', { merchantId: mid, reason }, [rooms.merchant(mid), rooms.superAdmin()])
}

export async function setAddons(mid: string, addons: { code: string; quantity: number }[]) {
  await db.tx(async (t) => {
    await t.query('DELETE FROM subscription_addons WHERE merchant_id = $1', [mid])
    for (const a of addons) {
      const def = await t.maybeOne<AddonRow>('SELECT * FROM addons WHERE code = $1', [a.code])
      if (!def) throw badRequest(`Unknown add-on ${a.code}`)
      await t.query('INSERT INTO subscription_addons (merchant_id, addon_code, quantity) VALUES ($1,$2,$3)', [mid, a.code, def.per_unit ? a.quantity : 1])
    }
  })
}

export const planOut = (p: PlanRow) => toCamel(p)
