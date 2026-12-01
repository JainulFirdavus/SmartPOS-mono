import { z } from 'zod'
import { parse } from '../../core'
import { deliverEmail } from './lib/mailer'

/** What other modules may ask of print: sending an email (renewal reminders). */
export type EmailInput = { to: string[]; subject: string; text: string; html?: string; merchantId?: string }

export async function sendEmail(input: EmailInput) {
  const b = parse(z.object({ to: z.array(z.string().email()).min(1), subject: z.string().max(200), text: z.string().max(20000), html: z.string().max(200000).optional(), merchantId: z.string().optional() }), input)
  await deliverEmail(b.merchantId ?? null, b.to, b.subject, b.text, b.html)
}
