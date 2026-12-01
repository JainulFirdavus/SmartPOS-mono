/**
 * npm run db:import-legacy -- --yes
 *
 * Copies every row from the microservice version's databases (rp_identity, rp_billing, rp_catalog, rp_orders, rp_print)
 * into this app's single database (one schema per module). The old databases are only read, never changed.
 *
 * The target module tables are emptied first, so run it once on a fresh install (npm run setup), then start the server.
 * Without --yes it only shows what it would copy.
 */
import pg from 'pg'

const { closeAllDbs, env } = await import('../apps/server/src/core')
const { databaseExists } = await import('../apps/server/src/core/db/database')
const { prepareDatabase } = await import('../apps/server/src/database')
const { MODULE_NAMES } = await import('../apps/server/src/config/modules')

const apply = process.argv.includes('--yes')
const BATCH = 500

const tablesOf = async (client: pg.Client, schema: string) =>
  (await client.query<{ table_name: string }>("SELECT table_name FROM information_schema.tables WHERE table_schema = $1 AND table_type = 'BASE TABLE' AND table_name <> '_migrations' ORDER BY table_name", [schema])).rows.map((r) => r.table_name)

const columnsOf = async (client: pg.Client, schema: string, table: string) =>
  (await client.query<{ column_name: string }>('SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2 ORDER BY ordinal_position', [schema, table])).rows.map((r) => r.column_name)

await prepareDatabase()
const target = new pg.Client({ connectionString: env.databaseUrl })
await target.connect()
let total = 0

try {
  for (const module of MODULE_NAMES) {
    const url = env.legacyDatabaseUrl(module)
    if (!(await databaseExists(url))) {
      console.log(`• ${module}: no database rp_${module}, skipped`)
      continue
    }
    const source = new pg.Client({ connectionString: url })
    await source.connect()
    try {
      const tables = await tablesOf(source, 'public')
      const targetTables = new Set(await tablesOf(target, module))
      const plan: { table: string; rows: number; cols: string[] }[] = []
      for (const table of tables) {
        if (!targetTables.has(table)) {
          console.log(`  ! ${module}.${table} does not exist here, skipped`)
          continue
        }
        const [from, to] = [await columnsOf(source, 'public', table), await columnsOf(target, module, table)]
        const cols = from.filter((c) => to.includes(c))
        const rows = Number((await source.query(`SELECT count(*) AS n FROM "${table}"`)).rows[0].n)
        plan.push({ table, rows, cols })
      }
      console.log(`• ${module}: ${plan.map((p) => `${p.table} ${p.rows}`).join(', ')}`)
      if (!apply) continue

      await target.query('BEGIN')
      // Copy in any order: foreign keys and triggers are not checked during the copy (the source was consistent).
      await target.query('SET LOCAL session_replication_role = replica')
      for (const p of plan) await target.query(`TRUNCATE "${module}"."${p.table}" CASCADE`)
      for (const p of plan) {
        const list = p.cols.map((c) => `"${c}"`).join(', ')
        for (let offset = 0; offset < p.rows; offset += BATCH) {
          const rows = (await source.query(`SELECT ${list} FROM "${p.table}" ORDER BY 1 LIMIT ${BATCH} OFFSET ${offset}`)).rows
          await target.query(`INSERT INTO "${module}"."${p.table}" (${list}) SELECT ${list} FROM json_populate_recordset(null::"${module}"."${p.table}", $1::json)`, [JSON.stringify(rows)])
        }
        total += p.rows
      }
      // Serial ids continue after the copied rows.
      const seqs = await target.query<{ seq: string; tbl: string; col: string }>(
        `SELECT s.relname AS seq, t.relname AS tbl, a.attname AS col FROM pg_class s
         JOIN pg_depend d ON d.objid = s.oid JOIN pg_class t ON t.oid = d.refobjid JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = d.refobjsubid
         JOIN pg_namespace n ON n.oid = s.relnamespace WHERE s.relkind = 'S' AND n.nspname = $1`,
        [module],
      )
      for (const s of seqs.rows) {
        await target.query(`SELECT setval('"${module}"."${s.seq}"', GREATEST(COALESCE((SELECT max("${s.col}") FROM "${module}"."${s.tbl}"), 0), 1))`)
      }
      await target.query('COMMIT')
    } catch (err) {
      await target.query('ROLLBACK').catch(() => {})
      throw err
    } finally {
      await source.end()
    }
  }
  console.log(apply ? `✓ Copied ${total} rows. Uploaded images: copy the old DATA_DIR/uploads folder to this app's DATA_DIR.` : 'Nothing copied yet. Run again with --yes to copy (this empties the module tables here first).')
} catch (err) {
  console.error('✗ Import failed, nothing was changed for the module that failed:', (err as Error).message)
  process.exitCode = 1
} finally {
  await target.end()
  await closeAllDbs()
}
