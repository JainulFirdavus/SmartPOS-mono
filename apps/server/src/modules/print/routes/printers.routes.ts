import { ADMIN_ROLES, testPageBytes, POS_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { merchantId, paramId, parse, requireMerchant, rowsToCamel } from '../../../core'
import { getMerchantSettings } from '../../orders/orders.api'
import { sendNetwork } from '../lib/network-printer'
import { logJob, printInvoice, printKitchen } from '../lib/print-jobs'
import { db } from '../print.db'

/** Network printers: test page, print a receipt or kitchen ticket, and the print log. */
export async function printerRoutes(app: FastifyInstance) {
  const admin = { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }
  const pos = { preHandler: requireMerchant({ roles: [...POS_ROLES, 'kitchen'], devices: ['KDS', 'KIOSK'] }) }

  app.post('/test', admin, async (req) => {
    const mid = merchantId(req)
    const { target, host, port, width } = parse(z.object({ target: z.enum(['receipt', 'kitchen']).default('receipt'), host: z.string().optional(), port: z.number().int().optional(), width: z.number().int().optional() }), req.body)
    const settings = await getMerchantSettings(mid)
    const p = settings.printer
    const h = host ?? (target === 'kitchen' ? p.kitchenHost : p.host)
    const prt = port ?? (target === 'kitchen' ? p.kitchenPort : p.port) ?? 9100
    try {
      await sendNetwork(h, prt, testPageBytes(settings.storeName, width ?? p.width, `Network ${h}:${prt}`))
      await logJob(mid, 'test', `${h}:${prt}`, null, true)
    } catch (err) {
      await logJob(mid, 'test', `${h}:${prt}`, null, false, (err as Error).message)
      throw err
    }
    return { ok: true }
  })

  app.post('/invoices/:id', pos, async (req) => {
    await printInvoice(merchantId(req), paramId(req), { reprint: (req.query as { reprint?: string }).reprint === '1' })
    return { ok: true }
  })
  app.post('/orders/:id/kitchen', pos, async (req) => {
    await printKitchen(merchantId(req), paramId(req))
    return { ok: true }
  })
  app.get('/jobs', admin, async (req) => rowsToCamel(await db.query('SELECT * FROM print_jobs WHERE merchant_id = $1 ORDER BY created_at DESC LIMIT 100', [merchantId(req)])))
}
