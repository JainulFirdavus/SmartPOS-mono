import type { FastifyInstance } from 'fastify'
import { myPlanRoutes } from './routes/my-plan.routes'
import { publicRoutes } from './routes/public.routes'
import { superCatalogRoutes } from './routes/super-catalog.routes'
import { superRequestRoutes } from './routes/super-requests.routes'
import { superBillingStatsRoutes } from './routes/super-stats.routes'
import { superSubscriptionRoutes } from './routes/super-subscriptions.routes'

export { MIGRATIONS as billingMigrations, db as billingDb } from './billing.db'
export { seedCatalog as seedBillingCatalog } from './billing.seed'
export { startReminders as startBillingJobs } from './reminders.job'

/** Billing module (/api/billing): plans, add-ons, subscriptions, SaaS payments, leads and plan checks. */
export default async function billingModule(app: FastifyInstance) {
  await publicRoutes(app)
  await myPlanRoutes(app)
  await superCatalogRoutes(app)
  await superSubscriptionRoutes(app)
  await superRequestRoutes(app)
  await superBillingStatsRoutes(app)
}
