import type { FastifyReply, FastifyRequest } from 'fastify'
import type { DeviceType, Role } from '@rp/shared'
import { forbidden, unauthorized } from '../http/errors'

/* Route guards, used as preHandler. */

type Guard = (req: FastifyRequest, reply: FastifyReply) => Promise<void>

export const requireAuth: Guard = async (req) => {
  if (!req.auth) throw unauthorized()
}

/** A signed-in person with one of the roles. Super admins pass every role check. */
export function requireRole(...roles: Role[]): Guard {
  return async (req) => {
    const a = req.auth
    if (!a || a.typ !== 'user') throw unauthorized()
    if (a.role === 'super_admin') return
    if (roles.length && !roles.includes(a.role)) throw forbidden()
  }
}

export const requireSuperAdmin: Guard = async (req) => {
  const a = req.auth
  if (!a || a.typ !== 'user') throw unauthorized()
  if (a.role !== 'super_admin') throw forbidden('Super admin access required')
}

/** A merchant-scoped caller: staff/owner token or a paired device. Optionally limited to roles / device types. */
export function requireMerchant(opts: { roles?: Role[]; devices?: DeviceType[] } = {}): Guard {
  return async (req) => {
    const a = req.auth
    if (!a) throw unauthorized()
    if (!a.mid) throw forbidden('Open a restaurant first (super admins use "Log in as")')
    if (a.typ === 'device') {
      if (!opts.devices || (opts.devices.length && !opts.devices.includes(a.dtype))) throw forbidden('This device cannot do that. Ask staff to sign in.')
      return
    }
    if (opts.roles?.length && !opts.roles.includes(a.role) && a.role !== 'super_admin') throw forbidden()
  }
}

export function merchantId(req: FastifyRequest): string {
  const mid = req.auth?.mid
  if (!mid) throw forbidden('No restaurant selected')
  return mid
}

export function actorName(req: FastifyRequest) {
  const a = req.auth
  if (!a) return 'guest'
  return a.typ === 'device' ? `${a.name} (device)` : a.name
}
