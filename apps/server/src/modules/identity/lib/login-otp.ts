import crypto from 'node:crypto'
import { env, HttpError, unauthorized } from '../../../core'
import { sendEmail } from '../../print/print.api'
import { db } from '../identity.db'
import type { UserRow } from './users'

/**
 * Super admin two-step sign-in. With SUPER_ADMIN_OTP=email or sms, a correct password does not sign in yet:
 * a 6-digit code is sent, and only the code (within its time and tries) gives the token.
 */
const MAX_ATTEMPTS = 5
const MAX_SENDS = 5
const RESEND_AFTER_SECONDS = 30

type Channel = 'email' | 'sms' | 'console'
type ChallengeRow = { id: string; user_id: string; code_hash: string; channel: Channel; sent_to: string; attempts: number; sends: number; expires_at: Date; last_sent_at: Date; used_at: Date | null }

/** Is a code needed for this user right now? */
export const otpRequiredFor = (user: UserRow) => user.role === 'super_admin' && env.superAdminOtp.channel !== 'off'

const hashCode = (challengeId: string, code: string) => crypto.createHmac('sha256', env.jwtSecret).update(`otp:${challengeId}:${code}`).digest('hex')
const newCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')

/** "j•••@gmail.com", "•••••6789": enough to recognise, not enough to learn the address. */
function mask(to: string, channel: Channel) {
  if (channel === 'email') {
    const [name, domain] = to.split('@')
    return `${name.slice(0, 1)}•••@${domain}`
  }
  return `•••••${to.replace(/\D/g, '').slice(-4)}`
}

/** Where the code goes: the super admin's own email / phone, or the address set in .env. */
function destination(user: UserRow & { phone?: string | null }): { channel: Channel; to: string } {
  const configured = env.superAdminOtp.channel
  if (configured === 'email') {
    const to = env.superAdminOtp.email || user.email
    if (!to) throw new HttpError(500, 'Sign-in codes are on (email) but this account has no email. Set SUPER_ADMIN_OTP_EMAIL in .env.')
    return { channel: 'email', to }
  }
  const to = env.superAdminOtp.phone || user.phone
  if (!to) throw new HttpError(500, 'Sign-in codes are on (SMS) but no phone number is set. Set SUPER_ADMIN_OTP_PHONE in .env (e.g. +60123456789).')
  if (env.sms.provider === 'console') {
    if (env.isProduction) throw new HttpError(500, 'SMS_PROVIDER=console is only for development. Set up Twilio in .env.')
    return { channel: 'console', to }
  }
  return { channel: 'sms', to }
}

async function sendSms(to: string, text: string) {
  const { twilioSid: sid, twilioToken: token, twilioFrom: from } = env.sms
  if (env.sms.provider !== 'twilio') throw new HttpError(500, `Unknown SMS_PROVIDER "${env.sms.provider}". Use twilio.`)
  if (!sid || !token || !from) throw new HttpError(500, 'SMS is not set up: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM are needed in .env.')
  const body = new URLSearchParams({ To: to, Body: text, ...(from.startsWith('MG') ? { MessagingServiceSid: from } : { From: from }) })
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!res.ok) {
    const data = await res.json().catch(() => null) as { message?: string } | null
    throw new HttpError(502, `The SMS could not be sent: ${data?.message ?? res.statusText}`)
  }
}

async function deliver(channel: Channel, to: string, code: string) {
  const minutes = env.superAdminOtp.ttlMinutes
  const text = `Your Smart POS sign-in code is ${code}. It expires in ${minutes} minutes. If you did not try to sign in, change your password.`
  if (channel === 'email') {
    await sendEmail({
      to: [to],
      subject: `Smart POS sign-in code: ${code}`,
      text,
      html: `<div style="font-family:system-ui,sans-serif;font-size:15px;color:#1c1917"><p>Your Smart POS super admin sign-in code:</p><p style="font-size:32px;font-weight:800;letter-spacing:8px;margin:16px 0">${code}</p><p style="color:#78716c">It expires in ${minutes} minutes. If you did not try to sign in, change your password.</p></div>`,
    })
  } else if (channel === 'sms') {
    await sendSms(to, text)
  } else {
    console.log(`[sign-in code] ${to}: ${code} (SMS_PROVIDER=console, development only)`)
  }
}

/** Password was right: create a challenge and send the code. */
export async function startChallenge(user: UserRow & { phone?: string | null }, ip: string) {
  const { channel, to } = destination(user)
  void pruneChallenges().catch(() => {})
  const code = newCode()
  const id = crypto.randomUUID()
  // Only one open challenge per user: older ones stop working.
  await db.query('UPDATE login_challenges SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [user.id])
  await db.query(
    `INSERT INTO login_challenges (id, user_id, code_hash, channel, sent_to, expires_at, ip) VALUES ($1,$2,$3,$4,$5, now() + make_interval(mins => $6), $7)`,
    [id, user.id, hashCode(id, code), channel, to, env.superAdminOtp.ttlMinutes, ip],
  )
  try {
    await deliver(channel, to, code)
  } catch (err) {
    await db.query('UPDATE login_challenges SET used_at = now() WHERE id = $1', [id])
    throw err
  }
  return publicChallenge(id, channel, to)
}

const publicChallenge = (id: string, channel: Channel, to: string) => ({
  otpRequired: true as const,
  challengeId: id,
  channel: channel === 'console' ? 'sms' : channel,
  sentTo: mask(to, channel),
  expiresInSeconds: env.superAdminOtp.ttlMinutes * 60,
  resendInSeconds: RESEND_AFTER_SECONDS,
})

async function openChallenge(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw unauthorized('This sign-in has expired. Enter your password again.')
  const c = await db.maybeOne<ChallengeRow>('SELECT * FROM login_challenges WHERE id = $1', [id])
  if (!c || c.used_at || new Date(c.expires_at) < new Date()) throw unauthorized('This code has expired or was already used. Enter your password again.')
  return c
}

/** Checks the code. Returns the user id when it is right (the challenge is then used up). */
export async function verifyChallenge(id: string, code: string) {
  const c = await openChallenge(id)
  if (c.attempts >= MAX_ATTEMPTS) throw unauthorized('Too many wrong codes. Enter your password again.')
  // Count the try first, so parallel guesses cannot get more than MAX_ATTEMPTS.
  const counted = await db.maybeOne<{ attempts: number }>('UPDATE login_challenges SET attempts = attempts + 1 WHERE id = $1 AND used_at IS NULL AND attempts < $2 RETURNING attempts', [id, MAX_ATTEMPTS])
  if (!counted) throw unauthorized('Too many wrong codes. Enter your password again.')
  const expected = Buffer.from(c.code_hash, 'hex')
  const given = Buffer.from(hashCode(id, code.trim()), 'hex')
  if (!crypto.timingSafeEqual(expected, given)) {
    const left = MAX_ATTEMPTS - counted.attempts
    if (left <= 0) await db.query('UPDATE login_challenges SET used_at = now() WHERE id = $1', [id])
    throw unauthorized(left > 0 ? `Wrong code. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong codes. Enter your password again.')
  }
  const used = await db.maybeOne<{ user_id: string }>('UPDATE login_challenges SET used_at = now() WHERE id = $1 AND used_at IS NULL RETURNING user_id', [id])
  if (!used) throw unauthorized('This code was already used. Enter your password again.')
  return used.user_id
}

/** "Send a new code": same challenge, new code, after a short wait and a few times at most. */
export async function resendChallenge(id: string) {
  const c = await openChallenge(id)
  const wait = RESEND_AFTER_SECONDS - Math.floor((Date.now() - new Date(c.last_sent_at).getTime()) / 1000)
  if (wait > 0) throw new HttpError(429, `Please wait ${wait} seconds before asking for a new code.`)
  if (c.sends >= MAX_SENDS) throw unauthorized('Too many codes sent. Enter your password again.')
  const code = newCode()
  await db.query(
    'UPDATE login_challenges SET code_hash = $2, sends = sends + 1, attempts = 0, last_sent_at = now(), expires_at = now() + make_interval(mins => $3) WHERE id = $1',
    [id, hashCode(id, code), env.superAdminOtp.ttlMinutes],
  )
  await deliver(c.channel, c.sent_to, code)
  return publicChallenge(id, c.channel, c.sent_to)
}

/** Old challenges are not needed after a day. */
export const pruneChallenges = () => db.query("DELETE FROM login_challenges WHERE created_at < now() - interval '1 day'")
