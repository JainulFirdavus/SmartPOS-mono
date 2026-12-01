import { FEATURES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { parse, publish, rooms, rowsToCamel } from '../../../core'
import { db } from '../billing.db'
import type { AddonRow, PlanRow } from '../billing.types'
import { planOut } from '../lib/subscriptions'

/** Public: the plans shown on the pricing page, and sales enquiries (leads). */
export async function publicRoutes(app: FastifyInstance) {
  app.get('/plans', async () => {
    const [plans, addons] = await Promise.all([
      db.query<PlanRow>('SELECT * FROM plans WHERE is_public ORDER BY sort_order, monthly_price'),
      db.query<AddonRow>('SELECT * FROM addons WHERE is_public ORDER BY sort_order'),
    ])
    return { plans: plans.map(planOut), addons: rowsToCamel(addons), features: FEATURES, trialDays: 30 }
  })

  app.post('/leads', async (req, reply) => {
    const body = parse(z.object({ name: z.string().trim().min(2).max(80), phone: z.string().trim().min(6).max(30), email: z.string().trim().email().optional().or(z.literal('')), restaurantName: z.string().trim().max(120).optional(), area: z.string().trim().max(120).optional(), planCode: z.string().max(40).optional(), message: z.string().max(1000).optional() }), req.body)
    const row = await db.one('INSERT INTO leads (name, phone, email, restaurant_name, area, plan_code, message) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *', [body.name, body.phone, body.email || null, body.restaurantName ?? null, body.area ?? null, body.planCode ?? null, body.message ?? null])
    await publish('lead.created', { id: row.id, name: body.name }, [rooms.superAdmin()])
    reply.code(201)
    return { ok: true }
  })
}
