import pg from 'pg'
import { env } from '../../config/env'
import { SCHEMAS } from '../../config/modules'

const quote = (name: string) => `"${name.replace(/"/g, '')}"`

/** Connects to the server's "postgres" database to create or remove the app database. */
async function withServer<T>(url: string, fn: (client: pg.Client, dbName: string) => Promise<T>) {
  const u = new URL(url)
  const dbName = decodeURIComponent(u.pathname.replace(/^\//, ''))
  u.pathname = '/postgres'
  const client = new pg.Client({ connectionString: u.toString() })
  await client.connect()
  try {
    return await fn(client, dbName)
  } finally {
    await client.end()
  }
}

/** Creates the database if it does not exist. Returns true when it was created. */
export const ensureDatabase = (url = env.databaseUrl) =>
  withServer(url, async (client, dbName) => {
    const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName])
    if (!exists.rowCount) await client.query(`CREATE DATABASE ${quote(dbName)}`)
    return !exists.rowCount
  })

/** Removes the whole database (npm run reset). */
export const removeDatabase = (url = env.databaseUrl) =>
  withServer(url, (client, dbName) => client.query(`DROP DATABASE IF EXISTS ${quote(dbName)} WITH (FORCE)`))

export const databaseExists = (url: string) =>
  withServer(url, async (client, dbName) => !!(await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName])).rowCount).catch(() => false)

/** One schema per module. pgcrypto lives in "public" so every schema can use it. */
export async function prepareSchemas(url = env.databaseUrl) {
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  try {
    await client.query('CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public')
    for (const s of SCHEMAS) await client.query(`CREATE SCHEMA IF NOT EXISTS ${quote(s)}`)
  } finally {
    await client.end()
  }
}
