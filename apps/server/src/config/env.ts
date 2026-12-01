import { config } from 'dotenv'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Repo root (apps/server/src/config -> ../../../..). The server reads the one root .env file. */
export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
config({ path: path.join(ROOT_DIR, '.env'), quiet: true })

const str = (key: string, fallback = '') => process.env[key]?.trim() || fallback
const num = (key: string, fallback: number) => Number(process.env[key]) || fallback

/** Every setting the server reads, in one place. */
export const env = {
  get isProduction() { return process.env.NODE_ENV === 'production' },
  get jwtSecret() {
    const secret = str('JWT_SECRET')
    if ((!secret || secret.startsWith('change-me')) && process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be set in production')
    return secret || 'dev-insecure-secret'
  },
  get apiPort() { return num('API_PORT', 8080) },
  get apiHost() { return str('API_HOST', '0.0.0.0') },
  get logLevel() { return str('LOG_LEVEL', 'warn') },
  get publicWebUrl() { return str('PUBLIC_WEB_URL', 'http://localhost:3100').replace(/\/$/, '') },
  get dataDir() {
    const dir = path.resolve(ROOT_DIR, str('DATA_DIR', './data'))
    fs.mkdirSync(dir, { recursive: true })
    return dir
  },
  /** The one database. Each module keeps its tables in its own Postgres schema inside it. */
  get databaseUrl() { return str('DATABASE_URL', 'postgresql://localhost:5432/smartpos') },
  /** Old microservice databases (rp_identity, rp_orders, ...). Only `npm run db:import-legacy` reads them. */
  legacyDatabaseUrl(name: string) { return `${str('LEGACY_PG_BASE_URL', 'postgresql://localhost:5432').replace(/\/$/, '')}/rp_${name}` },
  mail: {
    get host() { return str('MAIL_HOST') },
    get port() { return num('MAIL_PORT', 587) },
    get secure() { return str('MAIL_SECURE') === 'true' },
    get user() { return str('MAIL_USER') },
    get password() { return str('MAIL_PASSWORD') },
    get from() { return str('MAIL_FROM', 'Smart POS <no-reply@example.com>') },
  },
  str,
}
