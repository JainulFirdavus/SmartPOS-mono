import { ADMIN_ROLES, STAFF_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, merchantId, notFound, parse, publish, requireMerchant, rooms, rowsToCamel, toCamel } from '../../../core'
import { recordAudit } from '../../identity/identity.api'
import { db } from '../billing.db'
import { addonList } from '../billing.schemas'
import type { PlanRow, SubRow } from '../billing.types'
import { computeEntitlements } from '../lib/entitlements'
import { effective } from '../lib/subscription-status'
import { monthlyValue, planOut, setAddons, subscriptionChanged } from '../lib/subscriptions'

/** Restaurant admin → My plan: current subscription, payments, and plan / add-on changes. */
export async function myPlanRoutes(app: FastifyInstance) {
  app.get('/entitlements', { preHandler: requireMerchant({ roles: STAFF_ROLES, devices: [] }) }, async (req) => computeEntitlements(merchantId(req)))

  app.get('/my', { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }, async (req) => {
    const mid = merchantId(req)
    const sub = await db.maybeOne<SubRow>('SELECT * FROM subscriptions WHERE merchant_id = $1', [mid])
    if (!sub) throw notFound('No subscription')
    const [plan, addons, payments, requests, entitlements] = await Promise.all([
      db.one<PlanRow>('SELECT * FROM plans WHERE code = $1', [sub.plan_code]),
      db.query('SELECT sa.*, a.name, a.monthly_price, a.per_unit FROM subscription_addons sa JOIN addons a ON a.code = sa.addon_code WHERE sa.merchant_id = $1', [mid]),
      db.query('SELECT * FROM payments WHERE merchant_id = $1 ORDER BY paid_at DESC LIMIT 50', [mid]),
      db.query('SELECT * FROM change_requests WHERE merchant_id = $1 ORDER BY created_at DESC LIMIT 20', [mid]),
      computeEntitlements(mid),
    ])
    return { subscription: { ...toCamel(sub), ...effective(sub), monthlyValue: await monthlyValue(sub) }, plan: planOut(plan), addons: rowsToCamel(addons), payments: rowsToCamel(payments), requests: rowsToCamel(requests), entitlements }
  })

  /**
   * During the free trial an owner can switch plans and add-ons instantly. After that, changes become a request
   * the platform team confirms once the new amount is paid (no payment gateway yet).
   */
  app.post('/my/change', { preHandler: requireMerchant({ roles: ['owner'] }) }, async (req) => {
    const mid = merchantId(req)
    const body = parse(z.object({ planCode: z.string().optional(), cycle: z.enum(['monthly', 'yearly']).optional(), addons: addonList.optional(), message: z.string().max(500).optional() }), req.body)
    const sub = await db.one<SubRow>('SELECT * FROM subscriptions WHERE merchant_id = $1', [mid])
    if (body.planCode && !(await db.maybeOne('SELECT 1 FROM plans WHERE code = $1', [body.planCode]))) throw badRequest('Unknown plan')
    const eff = effective(sub)
    if (sub.status === 'trial' && eff.active) {
      await db.query('UPDATE subscriptions SET plan_code = COALESCE($2, plan_code), cycle = COALESCE($3, cycle), updated_at = now() WHERE merchant_id = $1', [mid, body.planCode ?? null, body.cycle ?? null])
      if (body.addons) await setAddons(mid, body.addons)
      await subscriptionChanged(mid, 'trial_change')
      await recordAudit({ merchantId: mid, actorName: req.auth?.typ === 'user' ? req.auth.name : 'owner', action: 'billing.trial_plan_changed', target: body.planCode, meta: body })
      return { applied: true, entitlements: await computeEntitlements(mid) }
    }
    await db.query('INSERT INTO change_requests (merchant_id, plan_code, cycle, addons, message, requested_by) VALUES ($1,$2,$3,$4,$5,$6)', [mid, body.planCode ?? null, body.cycle ?? null, JSON.stringify(body.addons ?? []), body.message ?? null, req.auth?.typ === 'user' ? req.auth.name : null])
    await publish('billing.request', { merchantId: mid }, [rooms.superAdmin()])
    return { applied: false, message: 'Request sent. Our team will confirm the change and the new amount shortly.' }
  })
}
