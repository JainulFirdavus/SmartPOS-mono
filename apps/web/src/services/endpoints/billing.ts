/** Billing module URLs: plans, entitlements, the restaurant's own plan, and the super admin views. */
export const billingEndpoints = {
  plans: '/billing/plans',
  leads: '/billing/leads',
  entitlements: '/billing/entitlements',
  myPlan: '/billing/my',
  changeMyPlan: '/billing/my/change',
}

export const superBillingEndpoints = {
  stats: '/billing/super/stats',
  catalog: '/billing/super/catalog',
  plans: '/billing/super/plans',
  plan: (code: string) => `/billing/super/plans/${code}`,
  addons: '/billing/super/addons',
  addon: (code: string) => `/billing/super/addons/${code}`,
  subscriptions: '/billing/super/subscriptions',
  subscription: (merchantId: string) => `/billing/super/subscriptions/${merchantId}`,
  subscriptionPayments: (merchantId: string) => `/billing/super/subscriptions/${merchantId}/payments`,
  payments: '/billing/super/payments',
  requests: '/billing/super/requests',
  request: (id: string) => `/billing/super/requests/${id}`,
  leads: '/billing/super/leads',
  lead: (id: string) => `/billing/super/leads/${id}`,
}
