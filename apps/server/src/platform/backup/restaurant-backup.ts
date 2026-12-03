import fs from 'node:fs'
import path from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { env } from '../../config/env'
import { createDb } from '../../core/db/client'
import { publish, rooms } from '../../core/events'
import { type BackupMeta, type BackupTrigger, fileFor, newName, writeMeta } from './backup.store'

/**
 * One restaurant's data, across every module's schema. Backup works at the database level (like pg_dump),
 * so it reads the tables directly instead of going through each module's API.
 */
const db = createDb(null, { max: 2 })

/**
 * What a restaurant backup holds, parents before children (restore inserts in this order, deletes in reverse).
 * Not included on purpose:
 * - billing (plan, payments): the platform's records, managed by the super admin
 * - identity.merchants and the audit log: the restaurant's account and its history stay as they are
 */
const TABLES: { table: string; where: string }[] = [
  { table: 'identity.outlets', where: 'merchant_id = $1' },
  { table: 'identity.users', where: 'merchant_id = $1' },
  { table: 'identity.devices', where: 'merchant_id = $1' },
  { table: 'identity.pairing_codes', where: 'merchant_id = $1' },
  { table: 'catalog.restaurants', where: 'merchant_id = $1' },
  { table: 'catalog.categories', where: 'merchant_id = $1' },
  { table: 'catalog.items', where: 'merchant_id = $1' },
  { table: 'catalog.modifier_groups', where: 'merchant_id = $1' },
  { table: 'catalog.modifiers', where: 'group_id IN (SELECT id FROM catalog.modifier_groups WHERE merchant_id = $1)' },
  { table: 'catalog.item_modifier_groups', where: 'item_id IN (SELECT id FROM catalog.items WHERE merchant_id = $1)' },
  { table: 'catalog.promotions', where: 'merchant_id = $1' },
  { table: 'catalog.uploads', where: 'merchant_id = $1' },
  { table: 'orders.settings', where: 'merchant_id = $1' },
  { table: 'orders.counters', where: 'merchant_id = $1' },
  { table: 'orders.tables', where: 'merchant_id = $1' },
  { table: 'orders.customers', where: 'merchant_id = $1' },
  { table: 'orders.rfid_cards', where: 'merchant_id = $1' },
  { table: 'orders.bills', where: 'merchant_id = $1' },
  { table: 'orders.orders', where: 'merchant_id = $1' },
  { table: 'orders.order_items', where: 'merchant_id = $1' },
  { table: 'orders.invoices', where: 'merchant_id = $1' },
  { table: 'orders.feedback', where: 'merchant_id = $1' },
  { table: 'orders.shifts', where: 'merchant_id = $1' },
  { table: 'orders.drawer_events', where: 'merchant_id = $1' },
  { table: 'print.mail_configs', where: 'merchant_id = $1' },
  { table: 'print.print_jobs', where: 'merchant_id = $1' },
  { table: 'print.email_log', where: 'merchant_id = $1' },
]

type RestaurantFile = {
  format: 'smartpos-restaurant'
  version: 1
  createdAt: string
  merchant: { id: string; name: string; slug: string | null }
  tables: Record<string, Record<string, unknown>[]>
  /** Uploaded images (file name → base64). */
  files: Record<string, string>
}

const uploadsOf = (merchantId: string) => path.join(env.dataDir, 'uploads', merchantId)

export async function merchantInfo(merchantId: string) {
  return db.maybeOne<{ id: string; name: string; slug: string | null }>(
    'SELECT m.id, m.name, r.slug FROM identity.merchants m LEFT JOIN catalog.restaurants r ON r.merchant_id = m.id WHERE m.id = $1', [merchantId])
}

export async function activeMerchantIds() {
  return (await db.query<{ id: string }>("SELECT id FROM identity.merchants WHERE status <> 'deleted' ORDER BY created_at")).map((r) => r.id)
}

export async function createRestaurantBackup(merchantId: string, trigger: BackupTrigger): Promise<BackupMeta> {
  const merchant = await merchantInfo(merchantId)
  if (!merchant) throw new Error('Restaurant not found')
  const data: RestaurantFile = { format: 'smartpos-restaurant', version: 1, createdAt: new Date().toISOString(), merchant, tables: {}, files: {} }
  // One snapshot: every table is read in the same repeatable-read transaction.
  await db.tx(async (t) => {
    await t.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY')
    for (const { table, where } of TABLES) {
      const row = await t.one<{ rows: Record<string, unknown>[] }>(`SELECT coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) AS rows FROM ${table} x WHERE ${where}`, [merchantId])
      data.tables[table] = row.rows
    }
  })
  const dir = uploadsOf(merchantId)
  if (fs.existsSync(dir)) {
    for (const f of fs.readdirSync(dir)) {
      const full = path.join(dir, f)
      if (fs.statSync(full).isFile()) data.files[f] = fs.readFileSync(full).toString('base64')
    }
  }
  const name = newName('restaurant', merchantId, merchant.slug || merchant.name, 'json.gz')
  const target = fileFor('restaurant', merchantId, name)
  fs.writeFileSync(`${target}.part`, gzipSync(JSON.stringify(data)))
  fs.renameSync(`${target}.part`, target)
  const meta: BackupMeta = { name, kind: 'restaurant', merchantId, restaurant: merchant.name, createdAt: data.createdAt, size: fs.statSync(target).size, trigger, driveFileId: null, driveError: null }
  writeMeta(meta)
  return meta
}

/** Current columns of a table, and which of them take their value from a sequence (serial ids). */
async function columnsOf(t: { query: typeof db.query }, table: string) {
  const [schema, name] = table.split('.')
  const cols = await t.query<{ column_name: string; serial: boolean }>(
    "SELECT column_name, coalesce(column_default LIKE 'nextval(%', false) AS serial FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2", [schema, name])
  return { names: new Set(cols.map((c) => c.column_name)), serial: cols.filter((c) => c.serial).map((c) => c.column_name) }
}

const ident = (s: string) => `"${s.replace(/"/g, '""')}"`

/**
 * Replaces this restaurant's data with the backup, in one transaction (all or nothing).
 * Other restaurants, plans and billing are not touched. Columns added since the backup get their defaults.
 */
export async function restoreRestaurantBackup(merchantId: string, file: string) {
  const data = JSON.parse(gunzipSync(fs.readFileSync(file)).toString('utf8')) as RestaurantFile
  if (data.format !== 'smartpos-restaurant') throw new Error('This is not a Smart POS restaurant backup')
  if (data.merchant.id !== merchantId) throw new Error('This backup belongs to another restaurant')

  await db.tx(async (t) => {
    for (const { table, where } of [...TABLES].reverse()) await t.query(`DELETE FROM ${table} WHERE ${where}`, [merchantId])
    for (const { table } of TABLES) {
      const rows = data.tables[table] ?? []
      if (!rows.length) continue
      const cols = await columnsOf(t, table)
      const list = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((c) => cols.names.has(c)).map(ident).join(', ')
      await t.query(`INSERT INTO ${table} (${list}) SELECT ${list} FROM jsonb_populate_recordset(NULL::${table}, $1::jsonb)`, [JSON.stringify(rows)])
      // Serial ids: make sure new rows do not collide with restored ones.
      for (const c of cols.serial) {
        await t.query(`SELECT setval(pg_get_serial_sequence($1, $2), greatest((SELECT max(${ident(c)}) FROM ${table}), 1))`, [table, c])
      }
    }
  })

  // Images: swap the folder after the data is in.
  const dir = uploadsOf(merchantId)
  const fresh = `${dir}.restoring`
  fs.rmSync(fresh, { recursive: true, force: true })
  fs.mkdirSync(fresh, { recursive: true })
  for (const [name, b64] of Object.entries(data.files)) {
    if (name.includes('/') || name.includes('\\') || name.startsWith('.')) continue
    fs.writeFileSync(path.join(fresh, name), Buffer.from(b64, 'base64'))
  }
  fs.rmSync(dir, { recursive: true, force: true })
  fs.renameSync(fresh, dir)

  // Open menus, POS and admin screens reload what changed.
  const slug = (data.tables['catalog.restaurants']?.[0]?.slug as string | undefined) ?? data.merchant.slug
  await publish('menu.changed', { merchantId, slug }, [rooms.merchant(merchantId), ...(slug ? [rooms.menu(slug)] : [])]).catch(() => {})
  return { restaurant: data.merchant.name, createdAt: data.createdAt }
}
