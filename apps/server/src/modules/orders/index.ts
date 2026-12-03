import type { FastifyInstance } from 'fastify'
import { billActionRoutes } from './routes/bill-actions.routes'
import { billRoutes } from './routes/bills.routes'
import { cardRoutes } from './routes/cards.routes'
import { cashRoutes } from './routes/cash.routes'
import { customerRoutes } from './routes/customers.routes'
import { guestRoutes } from './routes/guest.routes'
import { invoiceRoutes } from './routes/invoices.routes'
import { kioskRoutes } from './routes/kiosk.routes'
import { kitchenRoutes } from './routes/kitchen.routes'
import { orderRoutes } from './routes/orders.routes'
import { posRoutes } from './routes/pos.routes'
import { reportRoutes } from './routes/reports.routes'
import { settingsRoutes } from './routes/settings.routes'
import { tableRoutes } from './routes/tables.routes'

export { MIGRATIONS as ordersMigrations, db as ordersDb } from './orders.db'

/** Orders module (/api/orders): tables, QR / POS / kiosk orders, bills, payments, kitchen, invoices, shifts, reports. */
export default async function ordersModule(app: FastifyInstance) {
  await settingsRoutes(app)
  await tableRoutes(app)
  await cardRoutes(app)
  await guestRoutes(app)
  await posRoutes(app)
  await orderRoutes(app)
  await billRoutes(app)
  await billActionRoutes(app)
  await kioskRoutes(app)
  await kitchenRoutes(app)
  await invoiceRoutes(app)
  await cashRoutes(app)
  await reportRoutes(app)
  await customerRoutes(app)
}
