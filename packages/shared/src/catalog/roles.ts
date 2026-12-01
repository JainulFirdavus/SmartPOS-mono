import type { FeatureKey, Limits } from './plans'

/* ---- Roles & devices ---- */

export type Role = 'super_admin' | 'owner' | 'manager' | 'cashier' | 'waiter' | 'kitchen'
export const STAFF_ROLES: Role[] = ['owner', 'manager', 'cashier', 'waiter', 'kitchen']
export const ADMIN_ROLES: Role[] = ['owner', 'manager']
export const POS_ROLES: Role[] = ['owner', 'manager', 'cashier', 'waiter']
export const ROLE_LABELS: Record<Role, string> = { super_admin: 'Super admin', owner: 'Owner', manager: 'Manager', cashier: 'Cashier', waiter: 'Waiter', kitchen: 'Kitchen' }

export type DeviceType = 'POS' | 'MOBILE_POS' | 'KIOSK' | 'KDS' | 'ODS' | 'DISPLAY'
export const DEVICE_TYPES: { type: DeviceType; label: string; feature: FeatureKey; limit: keyof Limits | null; path: string }[] = [
  { type: 'POS', label: 'POS terminal', feature: 'pos', limit: 'pos_terminals', path: '/pos' },
  { type: 'MOBILE_POS', label: 'Mobile POS', feature: 'mobile_pos', limit: 'pos_terminals', path: '/pos' },
  { type: 'KIOSK', label: 'Self-ordering kiosk', feature: 'kiosk', limit: 'kiosks', path: '/kiosk' },
  { type: 'KDS', label: 'Kitchen display', feature: 'kds', limit: 'kds_screens', path: '/kds' },
  { type: 'ODS', label: 'Order display', feature: 'order_display', limit: 'kds_screens', path: '/ods' },
  { type: 'DISPLAY', label: 'Customer display', feature: 'customer_display', limit: null, path: '/pos/display' },
]
