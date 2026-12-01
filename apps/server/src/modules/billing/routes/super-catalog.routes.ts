import { FEATURES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { notFound, parse, publish, requireSuperAdmin, rooms, rowsToCamel, toCamel } from '../../../core'
import { db } from '../billing.db'
import { addonSchema, planSchema } from '../billing.schemas'
import type { PlanRow } from '../billing.types'
import { planOut } from '../lib/subscriptions'

/** Super admin: edit plans and add-ons (the pricing page reads them). */
export async function superCatalogRoutes(app: FastifyInstance) {
  const sa = { preHandler: requireSuperAdmin }

  app.get('/super/catalog', sa, async () => ({
    plans: (await db.query<PlanRow>('SELECT * FROM plans ORDER BY sort_order')).map(planOut),
    addons: rowsToCamel(await db.query('SELECT * FROM addons ORDER BY sort_order')),
    features: FEATURES,
  }))

  app.post('/super/plans', sa, async (req, reply) => {
    const body = parse(planSchema.extend({ code: z.string().trim().regex(/^[a-z0-9_-]{2,30}$/, 'Use lowercase letters, numbers, - or _') }), req.body)
    const row = await db.one<PlanRow>('INSERT INTO plans (code, name, tagline, monthly_price, yearly_price, currency, features, limits, highlight, is_public, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *', [body.code, body.name, body.tagline, body.monthlyPrice, body.yearlyPrice, body.currency, body.features, JSON.stringify(body.limits), body.highlight, body.isPublic, body.sortOrder])
    await publish('plans.changed', {}, [rooms.superAdmin()])
    reply.code(201)
    return planOut(row)
  })

  app.put('/super/plans/:code', sa, async (req) => {
    const body = parse(planSchema, req.body)
    const row = await db.maybeOne<PlanRow>('UPDATE plans SET name=$2, tagline=$3, monthly_price=$4, yearly_price=$5, currency=$6, features=$7, limits=$8, highlight=$9, is_public=$10, sort_order=$11, updated_at=now() WHERE code=$1 RETURNING *', [(req.params as { code: string }).code, body.name, body.tagline, body.monthlyPrice, body.yearlyPrice, body.currency, body.features, JSON.stringify(body.limits), body.highlight, body.isPublic, body.sortOrder])
    if (!row) throw notFound('Plan not found')
    if (body.highlight) await db.query('UPDATE plans SET highlight = false WHERE code <> $1', [row.code])
    await publish('plans.changed', { plan: row.code }, [rooms.superAdmin()])
    return planOut(row)
  })

  app.post('/super/addons', sa, async (req, reply) => {
    const body = parse(addonSchema.extend({ code: z.string().trim().regex(/^[a-z0-9_-]{2,30}$/) }), req.body)
    const row = await db.one('INSERT INTO addons (code, name, description, monthly_price, currency, features, limits_delta, per_unit, is_public, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *', [body.code, body.name, body.description, body.monthlyPrice, body.currency, body.features, JSON.stringify(body.limitsDelta), body.perUnit, body.isPublic, body.sortOrder])
    await publish('plans.changed', {}, [rooms.superAdmin()])
    reply.code(201)
    return toCamel(row)
  })
  app.put('/super/addons/:code', sa, async (req) => {
    const body = parse(addonSchema, req.body)
    const row = await db.maybeOne('UPDATE addons SET name=$2, description=$3, monthly_price=$4, currency=$5, features=$6, limits_delta=$7, per_unit=$8, is_public=$9, sort_order=$10, updated_at=now() WHERE code=$1 RETURNING *', [(req.params as { code: string }).code, body.name, body.description, body.monthlyPrice, body.currency, body.features, JSON.stringify(body.limitsDelta), body.perUnit, body.isPublic, body.sortOrder])
    if (!row) throw notFound('Add-on not found')
    await publish('plans.changed', { addon: row.code }, [rooms.superAdmin()])
    return toCamel(row)
  })
}
