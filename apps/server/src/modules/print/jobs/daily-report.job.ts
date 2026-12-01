import { localDate } from '../../../core'
import { getMerchantSettings } from '../../orders/orders.api'
import { sendDaily } from '../lib/daily-report'
import { db } from '../print.db'

/** Sends each restaurant's daily sales email once a day after its chosen time. Returns a stop function. */
export function startDailyScheduler() {
  const timer = setInterval(async () => {
    try {
      const configs = await db.query("SELECT * FROM mail_configs WHERE enabled AND array_length(recipients, 1) > 0")
      for (const c of configs) {
        const settings = await getMerchantSettings(c.merchant_id).catch(() => null)
        if (!settings) continue
        const today = localDate(settings.timezone)
        const now = new Intl.DateTimeFormat('en-GB', { timeZone: settings.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date())
        if (c.last_sent_date === today || now < c.send_time) continue
        try {
          await sendDaily(c.merchant_id, c.recipients)
          await db.query('UPDATE mail_configs SET last_sent_date = $2, last_sent_at = now(), last_error = NULL WHERE merchant_id = $1', [c.merchant_id, today])
        } catch (err) {
          await db.query('UPDATE mail_configs SET last_sent_date = $2, last_error = $3 WHERE merchant_id = $1', [c.merchant_id, today, (err as Error).message])
        }
      }
    } catch (err) {
      console.error('[print] daily scheduler', (err as Error).message)
    }
  }, 60_000)
  return () => clearInterval(timer)
}
