import { round2 } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, notFound, parse, requireSuperAdmin, rowsToCamel, toCamel } from '../../../core'
import { recordAudit } from '../../identity/identity.api'
import { db } from '../billing.db'
import { addonList, featureList, limitsSchema } from '../billing.schemas'
import type { PlanRow, SubRow } from '../billing.types'
import { computeEntitlements } from '../lib/entitlements'
import { effective } from '../lib/subscription-status'
import { monthlyValue, setAddons, subscriptionChanged } from '../lib/subscriptions'

/** Super admin: every subscription, overrides, and recorded payments. */
export async function superSubscriptionRoutes(app: FastifyInstance) {
  const sa = { preHandler: requireSuperAdmin }

  app.get('/super/subscriptions', sa, async () => {
    const subs = await db.query<SubRow & { plan_name: string; addon_count: number }>('SELECT s.*, p.name AS plan_name, (SELECT count(*)::int FROM subscription_addons sa WHERE sa.merchant_id = s.merchant_id) AS addon_count FROM subscriptions s JOIN plans p ON p.code = s.plan_code ORDER BY s.created_at DESC')
    return Promise.all(subs.map(async (s) => ({ ...toCamel(s), effectiveStatus: effective(s).status, active: effective(s).active, monthlyValue: await monthlyValue(s) })))
  })

  app.get('/super/subscriptions/:mid', sa, async (req) => {
    const mid = (req.params as { mid: string }).mid
    const sub = await db.maybeOne<SubRow>('SELECT * FROM subscriptions WHERE merchant_id = $1', [mid])
    if (!sub) throw notFound('Subscription not found')
    const [addons, payments, requests] = await Promise.all([
      db.query('SELECT sa.*, a.name, a.monthly_price, a.per_unit FROM subscription_addons sa JOIN addons a ON a.code = sa.addon_code WHERE sa.merchant_id = $1', [mid]),
      db.query('SELECT * FROM payments WHERE merchant_id = $1 ORDER BY paid_at DESC', [mid]),
      db.query('SELECT * FROM change_requests WHERE merchant_id = $1 ORDER BY created_at DESC', [mid]),
    ])
    return { subscription: { ...toCamel(sub), ...effective(sub), monthlyValue: await monthlyValue(sub) }, addons: rowsToCamel(addons), payments: rowsToCamel(payments), requests: rowsToCamel(requests), entitlements: await computeEntitlements(mid) }
  })

  app.patch('/super/subscriptions/:mid', sa, async (req) => {
    const mid = (req.params as { mid: string }).mid
    const body = parse(
      z.object({
        planCode: z.string(), cycle: z.enum(['monthly', 'yearly']), status: z.enum(['trial', 'active', 'past_due', 'suspended', 'cancelled']),
        trialEndsAt: z.coerce.date().nullable(), currentPeriodEnd: z.coerce.date().nullable(), graceDays: z.number().int().min(0).max(60),
        featuresAdd: featureList, featuresRemove: featureList, limitsOverride: limitsSchema.partial(), customPrice: z.number().min(0).nullable(), notes: z.string().max(2000).nullable(),
        addons: addonList,
      }).partial(),
      req.body,
    )
    const cur = await db.maybeOne<SubRow>('SELECT * FROM subscriptions WHERE merchant_id = $1', [mid])
    if (!cur) throw notFound('Subscription not found')
    if (body.planCode && !(await db.maybeOne('SELECT 1 FROM plans WHERE code = $1', [body.planCode]))) throw badRequest('Unknown plan')
    const { addons, ...fields } = body
    const map: Record<string, string> = { planCode: 'plan_code', trialEndsAt: 'trial_ends_at', currentPeriodEnd: 'current_period_end', graceDays: 'grace_days', featuresAdd: 'features_add', featuresRemove: 'features_remove', limitsOverride: 'limits_override', customPrice: 'custom_price' }
    const entries = Object.entries(fields).filter(([, v]) => v !== undefined)
    if (entries.length) {
      const sql = entries.map(([k], i) => `${map[k] ?? k} = $${i + 2}`).join(', ')
      await db.query(`UPDATE subscriptions SET ${sql}, updated_at = now() WHERE merchant_id = $1`, [mid, ...entries.map(([k, v]) => (k === 'limitsOverride' ? JSON.stringify(v) : v))])
    }
    if (addons) await setAddons(mid, addons)
    await recordAudit({ merchantId: mid, actorName: req.auth?.typ === 'user' ? req.auth.name : 'super admin', action: 'billing.subscription_updated', meta: body })
    await subscriptionChanged(mid, 'super_update')
    return computeEntitlements(mid)
  })

  /** Records a payment and extends the paid period by one cycle (or `months`). */
  app.post('/super/subscriptions/:mid/payments', sa, async (req, reply) => {
    const mid = (req.params as { mid: string }).mid
    const body = parse(z.object({ amount: z.number().min(0).optional(), method: z.enum(['cash', 'bank_transfer', 'card', 'online', 'other']).default('bank_transfer'), reference: z.string().max(120).optional(), notes: z.string().max(500).optional(), months: z.number().int().min(1).max(36).optional() }), req.body)
    const sub = await db.maybeOne<SubRow>('SELECT * FROM subscriptions WHERE merchant_id = $1', [mid])
    if (!sub) throw notFound('Subscription not found')
    const plan = await db.one<PlanRow>('SELECT * FROM plans WHERE code = $1', [sub.plan_code])
    const months = body.months ?? (sub.cycle === 'yearly' ? 12 : 1)
    const start = new Date(Math.max(Date.now(), sub.current_period_end?.getTime() ?? 0))
    const end = new Date(start)
    end.setMonth(end.getMonth() + months)
    const amount = body.amount ?? round2((await monthlyValue(sub)) * months)
    const payment = await db.tx(async (t) => {
      const p = await t.one('INSERT INTO payments (merchant_id, amount, currency, method, reference, period_start, period_end, notes, recorded_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *', [mid, amount, plan.currency, body.method, body.reference ?? null, start, end, body.notes ?? null, req.auth?.typ === 'user' ? req.auth.name : null])
      await t.query("UPDATE subscriptions SET status = 'active', current_period_end = $2, updated_at = now() WHERE merchant_id = $1", [mid, end])
      return p
    })
    await recordAudit({ merchantId: mid, actorName: req.auth?.typ === 'user' ? req.auth.name : 'super admin', action: 'billing.payment_recorded', target: `${plan.currency} ${amount}`, meta: { months, method: body.method } })
    await subscriptionChanged(mid, 'payment')
    reply.code(201)
    return toCamel(payment)
  })

  app.get('/super/payments', sa, async () => rowsToCamel(await db.query('SELECT * FROM payments ORDER BY paid_at DESC LIMIT 500')))
}
