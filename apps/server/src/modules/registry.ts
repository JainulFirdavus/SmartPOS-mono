import type { FastifyInstance } from 'fastify'
import type { ModuleName } from '../config/modules'
import type { Db } from '../core'
import billingModule, { billingDb, billingMigrations } from './billing'
import catalogModule, { catalogDb, catalogMigrations } from './catalog'
import identityModule, { identityDb, identityMigrations } from './identity'
import ordersModule, { ordersDb, ordersMigrations } from './orders'
import printModule, { printDb, printMigrations } from './print'

export type ModuleDef = {
  name: ModuleName
  /** Fastify plugin with the module's routes, mounted at /api/<name>. */
  routes: (app: FastifyInstance) => Promise<void>
  db: Db
  migrations: string
  /** Largest request body the module accepts. */
  bodyLimit: number
}

const MB = 1024 * 1024

/** Every module, in start-up order. Add a module here and it gets its schema, migrations and URL prefix. */
export const MODULES: ModuleDef[] = [
  { name: 'identity', routes: identityModule, db: identityDb, migrations: identityMigrations, bodyLimit: 1 * MB },
  { name: 'billing', routes: billingModule, db: billingDb, migrations: billingMigrations, bodyLimit: 1 * MB },
  { name: 'catalog', routes: catalogModule, db: catalogDb, migrations: catalogMigrations, bodyLimit: 4 * MB },
  { name: 'orders', routes: ordersModule, db: ordersDb, migrations: ordersMigrations, bodyLimit: 3 * MB },
  { name: 'print', routes: printModule, db: printDb, migrations: printMigrations, bodyLimit: 1 * MB },
]
