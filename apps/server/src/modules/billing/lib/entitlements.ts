import { type Entitlements, FEATURE_KEYS, type FeatureKey, type Limits } from '@rp/shared'
import { notFound } from '../../../core'
import { db } from '../billing.db'
import type { PlanRow, SubRow } from '../billing.types'
import { addLimits, effective } from './subscription-status'

/** What a restaurant may use right now: plan features + add-ons + overrides, limits, and whether the account is active. */
export async function computeEntitlements(mid: string): Promise<Entitlements> {
  const sub = await db.maybeOne<SubRow>('SELECT * FROM subscriptions WHERE merchant_id = $1', [mid])
  if (!sub) throw notFound('No subscription for this restaurant')
  const plan = await db.one<PlanRow>('SELECT * FROM plans WHERE code = $1', [sub.plan_code])
  const addons = await db.query<{ addon_code: string; quantity: number; features: string[]; limits_delta: Partial<Limits> }>(
    'SELECT sa.addon_code, sa.quantity, a.features, a.limits_delta FROM subscription_addons sa JOIN addons a ON a.code = sa.addon_code WHERE sa.merchant_id = $1',
    [mid],
  )
  const features = new Set<string>([...plan.features, ...addons.flatMap((a) => a.features), ...sub.features_add])
  for (const f of sub.features_remove) features.delete(f)
  let limits: Limits = { ...{ pos_terminals: 1, kiosks: 0, kds_screens: 0, outlets: 1, staff: 5 }, ...(plan.limits as Partial<Limits>) }
  for (const a of addons) limits = addLimits(limits, a.limits_delta, a.quantity)
  limits = { ...limits, ...sub.limits_override }
  const eff = effective(sub)
  return {
    merchantId: mid,
    planCode: plan.code,
    planName: plan.name,
    status: eff.status,
    active: eff.active,
    trialEndsAt: sub.trial_ends_at?.toISOString() ?? null,
    currentPeriodEnd: sub.current_period_end?.toISOString() ?? null,
    features: [...features].filter((f): f is FeatureKey => (FEATURE_KEYS as string[]).includes(f)),
    limits,
    addons: addons.map((a) => ({ code: a.addon_code, quantity: a.quantity })),
  }
}
