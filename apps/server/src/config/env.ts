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
  backup: {
    /** Where backups are kept on this server (default DATA_DIR/backups). */
    get dir() {
      const dir = path.resolve(ROOT_DIR, str('BACKUP_DIR', path.join(env.dataDir, 'backups')))
      fs.mkdirSync(dir, { recursive: true })
      return dir
    },
    /** Folder with pg_dump / pg_restore when they are not on PATH (e.g. /opt/homebrew/opt/postgresql@16/bin). */
    get pgBin() { return str('PG_BIN') },
  },
  /** Google OAuth client for copying backups to Google Drive (Super admin → Backups → Connect Google Drive). */
  google: {
    get clientId() { return str('GOOGLE_CLIENT_ID') },
    get clientSecret() { return str('GOOGLE_CLIENT_SECRET') },
    get redirectUri() { return str('GOOGLE_REDIRECT_URI', `${env.publicWebUrl}/api/backup/drive/callback`) },
  },
  /**
   * Super admin sign-in: after the password, a one-time code by email or SMS.
   * SUPER_ADMIN_OTP=off | email | sms (default off).
   */
  superAdminOtp: {
    get channel(): 'off' | 'email' | 'sms' {
      const v = str('SUPER_ADMIN_OTP', 'off').toLowerCase()
      return v === 'email' || v === 'sms' ? v : 'off'
    },
    /** Send codes here instead of the super admin's own email / phone (optional). */
    get email() { return str('SUPER_ADMIN_OTP_EMAIL') },
    get phone() { return str('SUPER_ADMIN_OTP_PHONE') },
    get ttlMinutes() { return Math.min(30, Math.max(1, num('SUPER_ADMIN_OTP_TTL_MINUTES', 5))) },
  },
  /** SMS for sign-in codes. SMS_PROVIDER=twilio (Twilio Messaging), or "console" in development (code printed in the server log). */
  sms: {
    get provider() { return str('SMS_PROVIDER', 'twilio').toLowerCase() },
    get twilioSid() { return str('TWILIO_ACCOUNT_SID') },
    get twilioToken() { return str('TWILIO_AUTH_TOKEN') },
    /** A Twilio phone number (+1415…) or a Messaging Service SID (MG…). */
    get twilioFrom() { return str('TWILIO_FROM') },
  },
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
