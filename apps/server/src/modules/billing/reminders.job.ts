import { listOwnerContacts } from '../identity/identity.api'
import { sendEmail } from '../print/print.api'
import { db } from './billing.db'
import type { SubRow } from './billing.types'

/** Daily renewal reminders to owners (sent with the print module's mailer. Returns a stop function). */
export function startReminders() {
  const run = async () => {
    try {
      const due = await db.query<SubRow & { plan_name: string }>(
        `SELECT s.*, p.name AS plan_name FROM subscriptions s JOIN plans p ON p.code = s.plan_code
         WHERE s.status IN ('active','trial')
           AND COALESCE(s.current_period_end, s.trial_ends_at) < now() + interval '7 days'
           AND (s.last_reminder_at IS NULL OR s.last_reminder_at < now() - interval '1 day')`,
      )
      for (const s of due) {
        const ends = s.current_period_end ?? s.trial_ends_at
        if (!ends) continue
        const owners = await listOwnerContacts(s.merchant_id).catch(() => [])
        if (!owners.length) continue
        const overdue = ends.getTime() < Date.now()
        const what = s.status === 'trial' ? 'free trial' : `${s.plan_name} subscription`
        await sendEmail({
          to: owners.map((o) => o.email),
          subject: overdue ? `Your ${what} has ended` : `Your ${what} ends on ${ends.toDateString()}`,
          text: `Hello ${owners[0].name},\n\nYour ${what} ${overdue ? 'ended' : 'ends'} on ${ends.toDateString()}. Open the admin portal → My plan to renew and keep your POS and QR ordering running.\n\nThank you.`,
        }).catch(() => {})
        await db.query('UPDATE subscriptions SET last_reminder_at = now() WHERE merchant_id = $1', [s.merchant_id])
      }
    } catch (err) {
      console.error('[billing] reminders failed', (err as Error).message)
    }
  }
  const first = setTimeout(run, 30_000)
  const every = setInterval(run, 60 * 60_000)
  return () => { clearTimeout(first); clearInterval(every) }
}
