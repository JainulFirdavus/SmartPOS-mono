import type { FastifyRequest } from 'fastify'
import { badRequest, conflict, forbidden, notFound, parse, updateSet } from '../../../core'
import { assertLimit } from '../../billing/plan-guard'
import { db } from '../identity.db'
import { staffBody } from '../identity.schemas'
import { audit } from './audit'
import { hashSecret, pinLookup } from './secrets'
import { publicUser, type UserRow } from './users'

export async function checkPinFree(mid: string, value: string, exceptId?: string) {
  const clash = await db.maybeOne('SELECT id FROM users WHERE merchant_id = $1 AND pin_lookup = $2 AND id <> $3', [mid, pinLookup(mid, value), exceptId ?? '00000000-0000-0000-0000-000000000000'])
  if (clash) throw conflict('Another staff member already uses this PIN')
}

export async function checkEmailFree(value: string, exceptId?: string) {
  const clash = await db.maybeOne('SELECT id FROM users WHERE lower(email) = lower($1) AND id <> $2', [value, exceptId ?? '00000000-0000-0000-0000-000000000000'])
  if (clash) throw conflict('Another account already uses this email')
}

export async function checkOutlet(mid: string, outletId: string | null | undefined) {
  if (!outletId) return
  const o = await db.maybeOne('SELECT id FROM outlets WHERE id = $1 AND merchant_id = $2', [outletId, mid])
  if (!o) throw notFound('Outlet not found')
}

/** Super admins (and their support sessions) may manage owners and skip the plan's staff limit. */
export const isPlatform = (req: FastifyRequest) => req.auth?.typ === 'user' && (req.auth.role === 'super_admin' || !!req.auth.imp)

export async function createStaff(req: FastifyRequest, mid: string, input: unknown) {
  const body = parse(staffBody, input)
  const a = req.auth!
  if (body.role === 'owner' && a.typ === 'user' && a.role !== 'owner' && a.role !== 'super_admin') throw forbidden('Only an owner can add another owner')
  if (!body.pin && !body.password) throw badRequest('Give the staff member a POS PIN, a password (for the admin portal), or both')
  if (body.password && !body.email) throw badRequest('An email is needed to sign in with a password')
  if (!isPlatform(req)) {
    const used = (await db.one<{ n: number }>('SELECT count(*)::int AS n FROM users WHERE merchant_id = $1 AND is_active', [mid])).n
    await assertLimit(mid, 'staff', used, 'staff accounts')
  }
  await checkOutlet(mid, body.outletId)
  if (body.email) await checkEmailFree(body.email)
  if (body.pin) await checkPinFree(mid, body.pin)
  const row = await db.one<UserRow>(
    'INSERT INTO users (merchant_id, outlet_id, name, email, phone, password_hash, pin_hash, pin_lookup, role, color) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *',
    [mid, body.outletId ?? null, body.name, body.email ?? null, body.phone ?? null, body.password ? await hashSecret(body.password) : null, body.pin ? await hashSecret(body.pin) : null, body.pin ? pinLookup(mid, body.pin) : null, body.role, body.color ?? '#f97316'],
  )
  await audit(req, 'staff.created', { merchantId: mid, target: `${body.name} (${body.role})` })
  return publicUser(row)
}

export async function updateStaff(req: FastifyRequest, mid: string, id: string, input: unknown) {
  const body = parse(staffBody.partial(), input)
  const current = await db.maybeOne<UserRow>('SELECT * FROM users WHERE id = $1 AND merchant_id = $2', [id, mid])
  if (!current) throw notFound('Staff member not found')
  const a = req.auth!
  if ((current.role === 'owner' || body.role === 'owner') && a.typ === 'user' && a.role !== 'owner' && a.role !== 'super_admin') throw forbidden('Only an owner can change an owner')
  if (current.role === 'owner' && (body.isActive === false || (body.role && body.role !== 'owner'))) {
    const owners = (await db.one<{ n: number }>("SELECT count(*)::int AS n FROM users WHERE merchant_id = $1 AND role = 'owner' AND is_active", [mid])).n
    if (owners <= 1) throw badRequest('A restaurant needs at least one active owner')
  }
  if (body.password && !(body.email ?? current.email)) throw badRequest('An email is needed to sign in with a password')
  await checkOutlet(mid, body.outletId)
  if (body.email && body.email !== current.email?.toLowerCase()) await checkEmailFree(body.email, id)
  if (body.pin) await checkPinFree(mid, body.pin, id)
  const { password: pw, pin: p, ...rest } = body
  const data: Record<string, unknown> = { ...rest }
  if (pw) data.passwordHash = await hashSecret(pw)
  if (p) Object.assign(data, { pinHash: await hashSecret(p), pinLookup: pinLookup(mid, p) })
  const set = updateSet(data, 3)
  if (!set.count) return publicUser(current)
  const row = await db.one<UserRow>(`UPDATE users SET ${set.sql}, updated_at = now() WHERE id = $1 AND merchant_id = $2 RETURNING *`, [id, mid, ...set.values])
  await audit(req, 'staff.updated', { merchantId: mid, target: row.name, meta: { ...rest, passwordChanged: !!pw, pinChanged: !!p } })
  return publicUser(row)
}

export async function deleteStaff(req: FastifyRequest, mid: string, id: string) {
  const current = await db.maybeOne<UserRow>('SELECT * FROM users WHERE id = $1 AND merchant_id = $2', [id, mid])
  if (!current) throw notFound('Staff member not found')
  if (current.role === 'owner') throw badRequest('Owners cannot be deleted. Change their role first.')
  await db.query('DELETE FROM users WHERE id = $1', [id])
  await audit(req, 'staff.deleted', { merchantId: mid, target: current.name })
  return { ok: true }
}
