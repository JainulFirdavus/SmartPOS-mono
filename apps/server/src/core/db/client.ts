import pg from 'pg'
import { env } from '../../config/env'
import type { SchemaName } from '../../config/modules'

// numeric/bigint come back as strings by default; money columns are numeric(12,2) and counts are bigint.
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (v) => (v === null ? null : Number(v)))
pg.types.setTypeParser(pg.types.builtins.INT8, (v) => (v === null ? null : Number(v)))

export type Queryable = { query: pg.Pool['query'] }

export type Db = {
  schema: SchemaName | null
  pool: pg.Pool
  query<T = any>(sql: string, params?: unknown[]): Promise<T[]>
  one<T = any>(sql: string, params?: unknown[]): Promise<T>
  maybeOne<T = any>(sql: string, params?: unknown[]): Promise<T | null>
  tx<T>(fn: (q: Tx) => Promise<T>): Promise<T>
  close(): Promise<void>
}

export type Tx = Omit<Db, 'tx' | 'close' | 'pool' | 'schema'> & { client: pg.PoolClient }

function wrap(runner: Queryable) {
  const query = async <T>(sql: string, params: unknown[] = []) => (await runner.query(sql, params)).rows as T[]
  return {
    query,
    async one<T>(sql: string, params: unknown[] = []) {
      const rows = await query<T>(sql, params)
      if (!rows[0]) throw new Error('Expected one row, got none')
      return rows[0]
    },
    async maybeOne<T>(sql: string, params: unknown[] = []) {
      return (await query<T>(sql, params))[0] ?? null
    },
  }
}

const all: Db[] = []

/**
 * A connection pool whose search_path is the module's schema, so module SQL keeps using plain table names
 * ("orders", "users") and never reads another module's tables by accident.
 */
export function createDb(schema: SchemaName | null, opts: { connectionString?: string; max?: number } = {}): Db {
  const pool = new pg.Pool({
    connectionString: opts.connectionString ?? env.databaseUrl,
    max: opts.max ?? 5,
    ...(schema && { options: `-c search_path=${schema},public` }),
  })
  pool.on('error', (err) => console.error(`[db:${schema ?? 'root'}] idle client error`, err.message))
  const db: Db = {
    schema,
    pool,
    ...wrap(pool),
    async tx(fn) {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const result = await fn({ client, ...wrap(client) } as Tx)
        await client.query('COMMIT')
        return result
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {})
        throw err
      } finally {
        client.release()
      }
    },
    close: () => pool.end(),
  }
  all.push(db)
  return db
}

/** Closes every pool (graceful shutdown, scripts). */
export const closeAllDbs = () => Promise.allSettled(all.splice(0).map((d) => d.close()))
