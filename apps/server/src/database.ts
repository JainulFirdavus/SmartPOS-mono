import { ensureBusTables, ensureDatabase, migrate, prepareSchemas } from './core'
import { seedBillingCatalog } from './modules/billing'
import { MODULES } from './modules/registry'

/**
 * Brings the database up to date: creates it if missing, one schema per module, every module's migrations,
 * the event outbox, and the default plans. Safe to run on every start.
 */
export async function prepareDatabase(opts: { log?: boolean } = {}) {
  const created = await ensureDatabase()
  await prepareSchemas()
  for (const m of MODULES) {
    const applied = await migrate(m.db, m.migrations)
    if (opts.log && applied.length) console.log(`  ${m.name}: applied ${applied.join(', ')}`)
  }
  await ensureBusTables()
  await seedBillingCatalog()
  return { created }
}
