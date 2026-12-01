import type { FastifyInstance } from 'fastify'
import { auditRoutes } from './routes/audit.routes'
import { authRoutes } from './routes/auth.routes'
import { deviceRoutes } from './routes/devices.routes'
import { merchantRoutes } from './routes/merchant.routes'
import { outletRoutes } from './routes/outlets.routes'
import { pairingRoutes } from './routes/pairing.routes'
import { staffRoutes } from './routes/staff.routes'
import { superMerchantUserRoutes } from './routes/super-merchant-users.routes'
import { superMerchantRoutes } from './routes/super-merchants.routes'
import { superStatsRoutes } from './routes/super-stats.routes'
import { superUserRoutes } from './routes/super-users.routes'

export { MIGRATIONS as identityMigrations, db as identityDb } from './identity.db'

/** Identity module (/api/identity): accounts, restaurants, outlets, staff, devices, audit log. */
export default async function identityModule(app: FastifyInstance) {
  await authRoutes(app)
  await pairingRoutes(app)
  await merchantRoutes(app)
  await outletRoutes(app)
  await staffRoutes(app)
  await deviceRoutes(app)
  await auditRoutes(app)
  await superStatsRoutes(app)
  await superMerchantRoutes(app)
  await superMerchantUserRoutes(app)
  await superUserRoutes(app)
}
