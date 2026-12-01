import type { DeviceType, Role } from '@rp/shared'

/**
 * Token kinds:
 *  - user:   a signed-in person (super admin, owner, manager, or staff after PIN login on a device)
 *  - device: a paired POS / kiosk / KDS / display. Long-lived; staff sign in on top of it with a PIN.
 */
export type UserClaims = {
  typ: 'user'
  sub: string
  name: string
  role: Role
  mid: string | null // merchant id (null for super admins)
  oid?: string | null // outlet the session is bound to (POS/staff sessions)
  did?: string | null // device the staff signed in on
  imp?: string | null // super admin id when impersonating a merchant owner
}
export type DeviceClaims = {
  typ: 'device'
  sub: string // device id
  name: string
  dtype: DeviceType
  mid: string
  oid: string
}
export type Claims = UserClaims | DeviceClaims

declare module 'fastify' {
  interface FastifyRequest {
    auth: Claims | null
  }
}
