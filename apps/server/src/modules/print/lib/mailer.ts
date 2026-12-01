import { badRequest, env, HttpError } from '../../../core'
import { db } from '../print.db'
import nodemailer from 'nodemailer'

let transport: nodemailer.Transporter | null = null
export function mailer() {
  if (!env.mail.host) return null
  transport ??= nodemailer.createTransport({ host: env.mail.host, port: env.mail.port, secure: env.mail.secure, auth: env.mail.user ? { user: env.mail.user, pass: env.mail.password } : undefined })
  return transport
}

/** Sends an email and logs it. Throws when MAIL_HOST is not set or sending fails. */
export async function deliverEmail(mid: string | null, to: string[], subject: string, text: string, html?: string) {
  const t = mailer()
  if (!t) {
    await db.query('INSERT INTO email_log (merchant_id, recipients, subject, ok, error) VALUES ($1,$2,$3,false,$4)', [mid, to, subject, 'MAIL_HOST is not configured'])
    throw badRequest('Email is not set up on this server (MAIL_HOST in .env).')
  }
  try {
    await t.sendMail({ from: env.mail.from, to, subject, text, html })
    await db.query('INSERT INTO email_log (merchant_id, recipients, subject, ok) VALUES ($1,$2,$3,true)', [mid, to, subject])
  } catch (err) {
    await db.query('INSERT INTO email_log (merchant_id, recipients, subject, ok, error) VALUES ($1,$2,$3,false,$4)', [mid, to, subject, (err as Error).message])
    throw new HttpError(502, `Email failed: ${(err as Error).message}`)
  }
}
