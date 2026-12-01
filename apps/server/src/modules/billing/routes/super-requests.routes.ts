import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { notFound, parse, requireSuperAdmin, rowsToCamel, toCamel } from '../../../core'
import { db } from '../billing.db'
import { setAddons, subscriptionChanged } from '../lib/subscriptions'

/** Super admin: plan change requests from restaurants, and sales leads. */
export async function superRequestRoutes(app: FastifyInstance) {
  const sa = { preHandler: requireSuperAdmin }

  app.get('/super/requests', sa, async () => rowsToCamel(await db.query("SELECT * FROM change_requests ORDER BY (status = 'open') DESC, created_at DESC LIMIT 200")))

  app.patch('/super/requests/:id', sa, async (req) => {
    const body = parse(z.object({ status: z.enum(['done', 'declined']), apply: z.boolean().default(false) }), req.body)
    const r = await db.maybeOne('SELECT * FROM change_requests WHERE id = $1', [(req.params as { id: string }).id])
    if (!r) throw notFound('Request not found')
    if (body.apply && body.status === 'done') {
      await db.query('UPDATE subscriptions SET plan_code = COALESCE($2, plan_code), cycle = COALESCE($3, cycle), updated_at = now() WHERE merchant_id = $1', [r.merchant_id, r.plan_code, r.cycle])
      if (Array.isArray(r.addons) && r.addons.length) await setAddons(r.merchant_id, r.addons)
      await subscriptionChanged(r.merchant_id, 'request_applied')
    }
    const row = await db.one("UPDATE change_requests SET status = $2, resolved_at = now() WHERE id = $1 RETURNING *", [r.id, body.status])
    return toCamel(row)
  })

  app.get('/super/leads', sa, async () => rowsToCamel(await db.query('SELECT * FROM leads ORDER BY created_at DESC LIMIT 500')))
  app.patch('/super/leads/:id', sa, async (req) => {
    const body = parse(z.object({ status: z.enum(['new', 'contacted', 'won', 'lost']) }), req.body)
    const row = await db.maybeOne('UPDATE leads SET status = $2 WHERE id = $1 RETURNING *', [(req.params as { id: string }).id, body.status])
    if (!row) throw notFound('Lead not found')
    return toCamel(row)
  })
}
