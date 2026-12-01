import { ADMIN_ROLES, POS_ROLES, STAFF_ROLES } from '@rp/shared'
import { requireMerchant } from '../../../core'

/** Who may call which route. */
export const pos = { preHandler: requireMerchant({ roles: POS_ROLES }) }
export const cashierRoles = requireMerchant({ roles: ['owner', 'manager', 'cashier'] })
export const admin = { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }
export const manager = requireMerchant({ roles: ['owner', 'manager'] })
export const kitchen = { preHandler: requireMerchant({ roles: [...POS_ROLES, 'kitchen'], devices: ['KDS', 'ODS'] }) }
export const anyScreen = { preHandler: requireMerchant({ roles: STAFF_ROLES, devices: [] }) }
