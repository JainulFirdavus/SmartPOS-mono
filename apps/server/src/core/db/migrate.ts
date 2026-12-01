import fs from 'node:fs'
import path from 'node:path'
import type { Db } from './client'

/** Applies every *.sql file in `dir` once, in name order, each in its own transaction (tracked per schema). */
export async function migrate(db: Db, dir: string) {
  await db.query('CREATE TABLE IF NOT EXISTS _migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())')
  const done = new Set((await db.query<{ name: string }>('SELECT name FROM _migrations')).map((r) => r.name))
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
  const applied: string[] = []
  for (const file of files) {
    if (done.has(file)) continue
    const sql = fs.readFileSync(path.join(dir, file), 'utf8')
    await db.tx(async (t) => {
      await t.query(sql)
      await t.query('INSERT INTO _migrations (name) VALUES ($1)', [file])
    })
    applied.push(file)
  }
  return applied
}
