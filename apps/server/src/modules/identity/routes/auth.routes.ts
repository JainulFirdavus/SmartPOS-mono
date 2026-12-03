import { POS_ROLES, type Role } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, forbidden, parse, requireAuth, rowsToCamel, signToken, toCamel, unauthorized } from '../../../core'
import { db } from '../identity.db'
import { email, password, pin } from '../identity.schemas'
import { audit } from '../lib/audit'
import { createMerchant, merchantStatus } from '../lib/merchants'
import { otpRequiredFor, resendChallenge, startChallenge, verifyChallenge } from '../lib/login-otp'
import { checkSecret, hashSecret, pinLookup } from '../lib/secrets'
import { publicUser, userClaims, type UserRow } from '../lib/users'

/** Issues the session token after a successful sign-in. */
async function signIn(user: UserRow, opts: { otp?: boolean } = {}) {
  await db.query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id])
  await audit(null, 'auth.login', { merchantId: user.merchant_id, actorId: user.id, actorName: user.name, meta: opts.otp ? { verifiedWith: 'code' } : undefined })
  return { token: signToken(userClaims(user), user.role === 'super_admin' ? '12h' : '7d'), user: publicUser(user) }
}

/** Sign in (email + password, plus a one-time code for super admins when SUPER_ADMIN_OTP is on, or staff PIN), sign up, change password and the current session. */
export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/login', async (req) => {
    const body = parse(z.object({ email, password: z.string().min(1) }), req.body)
    const user = await db.maybeOne<UserRow>('SELECT * FROM users WHERE lower(email) = $1', [body.email])
    if (!user || !(await checkSecret(body.password, user.password_hash))) throw unauthorized('Email or password is incorrect')
    if (!user.is_active) throw forbidden('This account is disabled')
    if (user.merchant_id) await merchantStatus(user.merchant_id)
    // Super admins with SUPER_ADMIN_OTP on: the password is right, now a code is sent (no token yet).
    if (otpRequiredFor(user)) {
      const challenge = await startChallenge(user, req.ip)
      await audit(null, 'auth.otp_sent', { actorId: user.id, actorName: user.name, meta: { channel: challenge.channel } })
      return challenge
    }
    return signIn(user)
  })

  /** Second step of a super admin sign-in: the code sent by email or SMS. */
  app.post('/auth/login/verify', async (req) => {
    const body = parse(z.object({ challengeId: z.string().min(1).max(64), code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code') }), req.body)
    const userId = await verifyChallenge(body.challengeId, body.code)
    const user = await db.maybeOne<UserRow>('SELECT * FROM users WHERE id = $1', [userId])
    if (!user?.is_active) throw forbidden('This account is disabled')
    return signIn(user, { otp: true })
  })

  app.post('/auth/login/resend', async (req) => {
    const body = parse(z.object({ challengeId: z.string().min(1).max(64) }), req.body)
    return resendChallenge(body.challengeId)
  })

  app.post('/auth/signup', async (req, reply) => {
    const body = parse(
      z.object({
        restaurantName: z.string().trim().min(2, 'Enter your restaurant name').max(80),
        ownerName: z.string().trim().min(2, 'Enter your name').max(80),
        email,
        password,
        phone: z.string().trim().max(30).optional(),
        planCode: z.string().default('premium'),
        cycle: z.enum(['monthly', 'yearly']).default('monthly'),
      }),
      req.body,
    )
    const { owner } = await createMerchant({ ...body, status: 'trial' }, req)
    reply.code(201)
    return { token: signToken(userClaims(owner), '7d'), user: publicUser(owner) }
  })

  /** Staff PIN sign-in on a paired device. */
  app.post('/auth/pin', async (req) => {
    const device = req.auth
    if (!device || device.typ !== 'device') throw unauthorized('This screen is not paired. Pair it from the admin portal first.')
    const body = parse(z.object({ pin }), req.body)
    await merchantStatus(device.mid)
    const dev = await db.maybeOne<{ is_active: boolean }>('SELECT is_active FROM devices WHERE id = $1', [device.sub])
    if (!dev?.is_active) throw unauthorized('This device was removed. Pair it again.')
    const user = await db.maybeOne<UserRow>('SELECT * FROM users WHERE merchant_id = $1 AND pin_lookup = $2', [device.mid, pinLookup(device.mid, body.pin)])
    if (!user || !(await checkSecret(body.pin, user.pin_hash))) throw unauthorized('Wrong PIN')
    if (!user.is_active) throw forbidden('This staff account is disabled')
    const allowed: Role[] = device.dtype === 'KDS' || device.dtype === 'ODS' ? ['kitchen', 'manager', 'owner'] : POS_ROLES
    if (!allowed.includes(user.role)) throw forbidden(`${user.role} accounts cannot use this screen`)
    if (user.outlet_id && user.outlet_id !== device.oid) throw forbidden('This staff member works at another outlet')
    await db.query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id])
    await audit(req, 'auth.pin_login', { merchantId: device.mid, actorId: user.id, actorName: user.name, meta: { device: device.name } })
    return { token: signToken(userClaims(user, { oid: device.oid, did: device.sub }), '14h'), user: publicUser(user) }
  })

  app.post('/auth/change-password', { preHandler: requireAuth }, async (req) => {
    const a = req.auth
    if (a?.typ !== 'user' || a.imp) throw forbidden()
    const body = parse(z.object({ currentPassword: z.string(), newPassword: password }), req.body)
    const user = await db.one<UserRow>('SELECT * FROM users WHERE id = $1', [a.sub])
    if (!(await checkSecret(body.currentPassword, user.password_hash))) throw badRequest('Current password is incorrect')
    await db.query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1', [a.sub, await hashSecret(body.newPassword)])
    await audit(req, 'auth.password_changed')
    return { ok: true }
  })

  app.get('/me', { preHandler: requireAuth }, async (req) => {
    const a = req.auth!
    const merchant = a.mid ? toCamel(await db.maybeOne('SELECT * FROM merchants WHERE id = $1', [a.mid])) : null
    const outlets = a.mid ? rowsToCamel(await db.query('SELECT * FROM outlets WHERE merchant_id = $1 ORDER BY created_at', [a.mid])) : []
    if (a.typ === 'device') {
      const device = await db.maybeOne('SELECT * FROM devices WHERE id = $1', [a.sub])
      if (!device?.is_active) throw unauthorized('This device was removed. Pair it again.')
      await db.query('UPDATE devices SET last_seen_at = now() WHERE id = $1', [a.sub])
      return { kind: 'device', device: toCamel(device), merchant, outlets }
    }
    const user = await db.maybeOne<UserRow>('SELECT * FROM users WHERE id = $1', [a.sub])
    if (!user?.is_active) throw unauthorized()
    return { kind: 'user', user: { ...publicUser(user), role: a.role }, impersonating: a.imp ?? null, merchant, outlets }
  })
}
