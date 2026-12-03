import fs from 'node:fs'
import path from 'node:path'
import { env } from '../../config/env'
import { badRequest } from '../../core/http/errors'

/**
 * Backup files on this server:
 *   <BACKUP_DIR>/platform/platform-2026-12-02-030000.tar.gz             whole platform (database + images)
 *   <BACKUP_DIR>/restaurants/<merchant id>/<slug>-2026-12-02-030000.json.gz   one restaurant
 * Each file has a "<file>.meta.json" next to it (when, why, size, Google Drive copy).
 */
export type BackupKind = 'platform' | 'restaurant'
export type BackupTrigger = 'daily' | 'manual' | 'before-restore'

export type BackupMeta = {
  name: string
  kind: BackupKind
  merchantId: string | null
  restaurant: string | null
  createdAt: string
  size: number
  trigger: BackupTrigger
  driveFileId: string | null
  driveError: string | null
}

/** A backup as listed in the portals: on this server, in Google Drive, or both. */
export type BackupEntry = BackupMeta & { local: boolean; inDrive: boolean }

const NAME = /^[a-z0-9-]{1,80}-\d{4}-\d{2}-\d{2}-\d{6}\.(tar|json)\.gz$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function dirFor(kind: BackupKind, merchantId?: string | null) {
  if (kind === 'restaurant' && !UUID.test(merchantId ?? '')) throw badRequest('Unknown restaurant')
  const dir = kind === 'platform' ? path.join(env.backup.dir, 'platform') : path.join(env.backup.dir, 'restaurants', merchantId!)
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

/** Full path of a backup file; refuses anything that is not a backup file name (no "../"). */
export function fileFor(kind: BackupKind, merchantId: string | null, name: string) {
  if (!NAME.test(name)) throw badRequest('Not a backup file name')
  return path.join(dirFor(kind, merchantId), name)
}

/**
 * A new file name "<prefix>-YYYY-MM-DD-HHMMSS.<ext>" (server local time) that no backup uses yet.
 * Two backups in the same second (e.g. the safety backup right before a restore) get the next free second,
 * so one never overwrites the other.
 */
export function newName(kind: BackupKind, merchantId: string | null, prefix: string, ext: 'tar.gz' | 'json.gz') {
  const p = (n: number) => String(n).padStart(2, '0')
  const safe = prefix.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'restaurant'
  const dir = dirFor(kind, merchantId)
  for (let t = Date.now(); ; t += 1000) {
    const at = new Date(t)
    const name = `${safe}-${at.getFullYear()}-${p(at.getMonth() + 1)}-${p(at.getDate())}-${p(at.getHours())}${p(at.getMinutes())}${p(at.getSeconds())}.${ext}`
    if (!fs.existsSync(path.join(dir, name)) && !fs.existsSync(path.join(dir, `${name}.meta.json`))) return name
  }
}

export function writeMeta(meta: BackupMeta) {
  fs.writeFileSync(`${fileFor(meta.kind, meta.merchantId, meta.name)}.meta.json`, JSON.stringify(meta, null, 2))
}

export function readMeta(kind: BackupKind, merchantId: string | null, name: string): BackupMeta | null {
  try {
    return JSON.parse(fs.readFileSync(`${fileFor(kind, merchantId, name)}.meta.json`, 'utf8'))
  } catch {
    return null
  }
}

/** Backups on this server, newest first. */
export function listLocal(kind: BackupKind, merchantId: string | null): BackupMeta[] {
  const dir = dirFor(kind, merchantId)
  return fs.readdirSync(dir)
    .filter((f) => NAME.test(f))
    .map((name) => {
      const meta = readMeta(kind, merchantId, name)
      const stat = fs.statSync(path.join(dir, name))
      return meta ?? { name, kind, merchantId, restaurant: null, createdAt: stat.mtime.toISOString(), size: stat.size, trigger: 'manual' as const, driveFileId: null, driveError: null }
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function removeLocal(kind: BackupKind, merchantId: string | null, name: string) {
  const file = fileFor(kind, merchantId, name)
  fs.rmSync(file, { force: true })
  fs.rmSync(`${file}.meta.json`, { force: true })
}

/** Restaurants that have backups on this server (for the daily clean-up). */
export function restaurantDirs() {
  const root = path.join(env.backup.dir, 'restaurants')
  return fs.existsSync(root) ? fs.readdirSync(root).filter((d) => UUID.test(d)) : []
}

export const isOlderThan = (createdAt: string, days: number) => Date.now() - new Date(createdAt).getTime() > days * 86_400_000
