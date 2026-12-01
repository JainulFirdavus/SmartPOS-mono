import type { FastifyInstance } from 'fastify'
import { categoryRoutes } from './routes/categories.routes'
import { itemRoutes } from './routes/items.routes'
import { modifierGroupRoutes } from './routes/modifier-groups.routes'
import { promotionRoutes } from './routes/promotions.routes'
import { publicMenuRoutes } from './routes/public-menu.routes'
import { restaurantRoutes } from './routes/restaurant.routes'
import { sellingMenuRoutes } from './routes/selling-menu.routes'
import { uploadRoutes } from './routes/uploads.routes'

export { MIGRATIONS as catalogMigrations, db as catalogDb } from './catalog.db'

/** Catalog module (/api/catalog): menus, dishes, modifiers, promotions, images and the guest QR menu. */
export default async function catalogModule(app: FastifyInstance) {
  await publicMenuRoutes(app)
  await uploadRoutes(app)
  await restaurantRoutes(app)
  await categoryRoutes(app)
  await itemRoutes(app)
  await modifierGroupRoutes(app)
  await promotionRoutes(app)
  await sellingMenuRoutes(app)
}
