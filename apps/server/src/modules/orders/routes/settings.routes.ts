import { settingsBody } from '../orders.schemas'
import type { FastifyInstance } from 'fastify'
import { badRequest, merchantId, parse, publish, rooms, updateSet } from '../../../core'
import { admin, anyScreen } from '../lib/access'
import { getSettings, settingsOut } from '../lib/settings'
import { db } from '../orders.db'

/** Restaurant settings: tax, receipts, payments, QR and kiosk options, POS and kitchen display look, printers. */
export async function settingsRoutes(app: FastifyInstance) {
  app.get('/settings', anyScreen, async (req) => settingsOut(await getSettings(merchantId(req))))
  app.put('/settings', admin, async (req) => {
    const mid = merchantId(req)
    const data = parse(settingsBody, req.body)
    if (data.duitnowQrImage && !/^(data:image\/(png|jpeg|webp);base64,|https?:\/\/|\/api\/)/.test(data.duitnowQrImage)) throw badRequest('The DuitNow QR must be an image')
    // updateSet sends arrays as Postgres arrays; these are jsonb lists, so send them as JSON.
    const values: Record<string, unknown> = { ...data, kioskQuickNotes: data.kioskQuickNotes && JSON.stringify(data.kioskQuickNotes), customPresets: data.customPresets && JSON.stringify(data.customPresets) }
    const set = updateSet(values, 2)
    if (!set.count) throw badRequest('Nothing to update')
    const row = await db.one(`UPDATE settings SET ${set.sql}, updated_at = now() WHERE merchant_id = $1 RETURNING *`, [mid, ...set.values])
    await publish('settings.changed', { merchantId: mid, settings: settingsOut(row) }, [rooms.merchant(mid)])
    return settingsOut(row)
  })
}
