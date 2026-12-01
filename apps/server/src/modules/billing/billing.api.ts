import { z } from 'zod'
import { badRequest, notFound, parse } from '../../core'
import { db } from './billing.db'
import { DAY, type SubRow } from './billing.types'
import { subscriptionChanged } from './lib/subscriptions'

/**
 * What other modules may ask of billing. In the microservice version these were /internal/* HTTP calls;
 * here they are plain function calls.
 */

export type NewSubscription = { merchantId: string; planCode: string; cycle: 'monthly' | 'yearly'; status: 'trial' | 'active' }

/** A new restaurant's subscription: a 30-day trial, or a paid first period. */
export async function createSubscription(input: NewSubscription) {
  const body = parse(z.object({ merchantId: z.string().uuid(), planCode: z.string(), cycle: z.enum(['monthly', 'yearly']), status: z.enum(['trial', 'active']) }), input)
  if (!(await db.maybeOne('SELECT 1 FROM plans WHERE code = $1', [body.planCode]))) throw badRequest('Unknown plan')
  const trialEnds = new Date(Date.now() + 30 * DAY)
  const periodEnd = new Date()
  periodEnd.setMonth(periodEnd.getMonth() + (body.cycle === 'yearly' ? 12 : 1))
  await db.query(
    'INSERT INTO subscriptions (merchant_id, plan_code, cycle, status, trial_ends_at, current_period_end) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (merchant_id) DO NOTHING',
    [body.merchantId, body.planCode, body.cycle, body.status, body.status === 'trial' ? trialEnds : null, body.status === 'active' ? periodEnd : null],
  )
  await subscriptionChanged(body.merchantId, 'created')
}

/** Suspends a restaurant, or reactivates it: back to trial if the trial has not ended, otherwise active (the period end decides access). */
export async function setSubscriptionSuspended(mid: string, suspended: boolean) {
  const sub = await db.maybeOne<SubRow>('SELECT * FROM subscriptions WHERE merchant_id = $1', [mid])
  if (!sub) throw notFound('Subscription not found')
  const next = suspended ? 'suspended' : sub.trial_ends_at && sub.trial_ends_at.getTime() > Date.now() && !sub.current_period_end ? 'trial' : 'active'
  await db.query('UPDATE subscriptions SET status = $2, updated_at = now() WHERE merchant_id = $1', [mid, next])
  await subscriptionChanged(mid, suspended ? 'suspended' : 'reactivated')
  return next
}

/** Clean-up when creating a restaurant failed half way. */
export async function removeMerchantBilling(mid: string) {
  await db.query('DELETE FROM subscriptions WHERE merchant_id = $1', [mid])
}
