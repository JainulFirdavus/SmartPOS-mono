import fs from 'node:fs'
import path from 'node:path'
import { env } from '../../config/env'

/**
 * Backup settings live in a file next to the backups, not in the database,
 * so restoring an older database never turns the schedule off or disconnects Google Drive.
 */
export type BackupSettings = {
  /** Make the daily backup automatically. */
  enabled: boolean
  /** Server local time for the daily backup, "HH:MM". */
  time: string
  /** Delete backups older than this (on this server and in Google Drive). */
  keepDays: number
  drive: { refreshToken: string | null; email: string | null; folderId: string | null }
  /** Date (server local, YYYY-MM-DD) of the last daily run, so it runs once a day. */
  lastDailyDate: string | null
  lastRun: { at: string; ok: boolean; message: string } | null
}

const DEFAULTS: BackupSettings = {
  enabled: true,
  time: '03:00',
  keepDays: 14,
  drive: { refreshToken: null, email: null, folderId: null },
  lastDailyDate: null,
  lastRun: null,
}

const file = () => path.join(env.backup.dir, 'settings.json')

export function readSettings(): BackupSettings {
  try {
    const saved = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return { ...DEFAULTS, ...saved, drive: { ...DEFAULTS.drive, ...saved.drive } }
  } catch {
    return structuredClone(DEFAULTS)
  }
}

/** Saves a change (owner-only file permissions: it holds the Google Drive sign-in). */
export function updateSettings(change: (s: BackupSettings) => void) {
  const s = readSettings()
  change(s)
  const tmp = `${file()}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, file())
  return s
}

/** Settings as the super admin sees them (never the Google token itself). */
export function publicSettings(s = readSettings()) {
  return {
    enabled: s.enabled,
    time: s.time,
    keepDays: s.keepDays,
    lastRun: s.lastRun,
    drive: {
      configured: !!(env.google.clientId && env.google.clientSecret),
      connected: !!s.drive.refreshToken,
      email: s.drive.email,
      redirectUri: env.google.redirectUri,
    },
  }
}
