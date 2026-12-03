/** Identity module URLs: sign-in, the restaurant, outlets, staff, devices, audit log, and the super admin views. */
const q = encodeURIComponent

export const identityEndpoints = {
  login: '/identity/auth/login',
  /** Super admin second step (when SUPER_ADMIN_OTP is on): the emailed / texted code. */
  loginVerify: '/identity/auth/login/verify',
  loginResend: '/identity/auth/login/resend',
  signup: '/identity/auth/signup',
  pinLogin: '/identity/auth/pin',
  changePassword: '/identity/auth/change-password',
  me: '/identity/me',
  pairDevice: '/identity/devices/pair',
  merchant: '/identity/merchant',
  outlets: '/identity/outlets',
  outlet: (id: string) => `/identity/outlets/${id}`,
  staff: '/identity/staff',
  staffMember: (id: string) => `/identity/staff/${id}`,
  devices: '/identity/devices',
  device: (id: string) => `/identity/devices/${id}`,
  pairingCodes: '/identity/pairing-codes',
  audit: (limit = 300) => `/identity/audit?limit=${limit}`,
}

export const superIdentityEndpoints = {
  stats: '/identity/super/stats',
  merchants: (search = '') => (search ? `/identity/super/merchants?q=${q(search)}` : '/identity/super/merchants'),
  merchant: (id: string) => `/identity/super/merchants/${id}`,
  merchantUsers: (id: string) => `/identity/super/merchants/${id}/users`,
  impersonate: (id: string) => `/identity/super/merchants/${id}/impersonate`,
  admins: '/identity/super/admins',
  users: (search = '', role = '') => `/identity/super/users?q=${q(search)}${role ? `&role=${role}` : ''}`,
  user: (id: string) => `/identity/super/users/${id}`,
  devices: '/identity/super/devices',
  audit: (limit = 500) => `/identity/super/audit?limit=${limit}`,
}
