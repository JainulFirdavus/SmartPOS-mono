import { toCamel } from '../../../core'
import type { Role } from '@rp/shared'
import type { UserClaims } from '../../../core'

export type UserRow = {
  id: string
  merchant_id: string | null
  outlet_id: string | null
  name: string
  email: string | null
  phone: string | null
  password_hash: string | null
  pin_hash: string | null
  role: Role
  color: string
  is_active: boolean
  last_login_at: Date | null
  created_at: Date
}

/** Public shape of a user (never includes hashes). */
export function publicUser(u: UserRow) {
  const { password_hash, pin_hash, ...rest } = u as UserRow & { pin_lookup?: string }
  delete (rest as { pin_lookup?: string }).pin_lookup
  return { ...toCamel(rest), hasPassword: !!password_hash, hasPin: !!pin_hash }
}

export function userClaims(u: UserRow, extra: Partial<UserClaims> = {}): UserClaims {
  return { typ: 'user', sub: u.id, name: u.name, role: u.role, mid: u.merchant_id, oid: u.outlet_id, ...extra }
}
