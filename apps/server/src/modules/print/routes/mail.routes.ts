import { ADMIN_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, env, merchantId, parse, requireMerchant, toCamel } from '../../../core'
import { sendDaily } from '../lib/daily-report'
import { db } from '../print.db'

/** Daily sales report email: settings and a test send. */
export async function mailRoutes(app: FastifyInstance) {
  const admin = { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }

  app.get('/mail', admin, async (req) => {
    const mid = merchantId(req)
    const row = await db.maybeOne('SELECT * FROM mail_configs WHERE merchant_id = $1', [mid])
    return { ...(row ? toCamel(row) : { enabled: false, recipients: [], sendTime: '22:00' }), smtpConfigured: !!env.mail.host }
  })
  app.put('/mail', admin, async (req) => {
    const mid = merchantId(req)
    const b = parse(z.object({ enabled: z.boolean(), recipients: z.array(z.string().trim().email('Enter valid email addresses')).max(10), sendTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM') }), req.body)
    if (b.enabled && !b.recipients.length) throw badRequest('Add at least one email address')
    const row = await db.one('INSERT INTO mail_configs (merchant_id, enabled, recipients, send_time) VALUES ($1,$2,$3,$4) ON CONFLICT (merchant_id) DO UPDATE SET enabled = $2, recipients = $3, send_time = $4, updated_at = now() RETURNING *', [mid, b.enabled, b.recipients, b.sendTime])
    return toCamel(row)
  })
  app.post('/mail/test', admin, async (req) => {
    const mid = merchantId(req)
    const row = await db.maybeOne('SELECT * FROM mail_configs WHERE merchant_id = $1', [mid])
    if (!row?.recipients?.length) throw badRequest('Save at least one recipient first')
    await sendDaily(mid, row.recipients)
    return { ok: true }
  })
}
