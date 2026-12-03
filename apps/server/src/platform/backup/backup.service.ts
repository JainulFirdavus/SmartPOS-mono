import fs from 'node:fs'
import { conflict, notFound } from '../../core/http/errors'
import { readSettings, updateSettings } from './backup.settings'
import {
  type BackupEntry, type BackupKind, type BackupMeta, type BackupTrigger,
  fileFor, isOlderThan, listLocal, readMeta, removeLocal, restaurantDirs, writeMeta,
} from './backup.store'
import { deleteFromDrive, downloadFromDrive, driveConnected, listDrive, uploadToDrive } from './google-drive'
import { createPlatformBackup, restorePlatformBackup } from './platform-backup'
import { activeMerchantIds, createRestaurantBackup, restoreRestaurantBackup } from './restaurant-backup'

/* ---------- one job at a time ---------- */

let busy: string | null = null

/** Runs backup / restore work one at a time (a restore during a backup would mix old and new data). */
async function exclusive<T>(label: string, work: () => Promise<T>): Promise<T> {
  if (busy) throw conflict(`Please wait: ${busy} is still running`)
  busy = label
  try {
    return await work()
  } finally {
    busy = null
  }
}

export const currentJob = () => busy

/* ---------- making backups ---------- */

/** Copies a new backup to Google Drive when connected. A Drive failure keeps the local backup and is shown in the list. */
async function copyToDrive(meta: BackupMeta) {
  if (!driveConnected()) return meta
  try {
    meta.driveFileId = await uploadToDrive(fileFor(meta.kind, meta.merchantId, meta.name), meta)
    meta.driveError = null
  } catch (err) {
    meta.driveError = (err as Error).message
  }
  writeMeta(meta)
  return meta
}

const backupPlatform = async (trigger: BackupTrigger) => copyToDrive(await createPlatformBackup(trigger))
const backupRestaurant = async (merchantId: string, trigger: BackupTrigger) => copyToDrive(await createRestaurantBackup(merchantId, trigger))

export const runPlatformBackup = () => exclusive('a platform backup', () => backupPlatform('manual'))
export const runRestaurantBackup = (merchantId: string) => exclusive('a backup', () => backupRestaurant(merchantId, 'manual'))

/**
 * The daily backup: the whole platform, then each restaurant on its own (so each owner can restore just theirs),
 * then old backups are removed. Returns a one-line summary for the super admin.
 */
export function runDaily(trigger: BackupTrigger = 'daily') {
  return exclusive('the daily backup', async () => {
    const problems: string[] = []
    let restaurants = 0
    try {
      const p = await backupPlatform(trigger)
      if (p.driveError) problems.push(`Drive: ${p.driveError}`)
    } catch (err) {
      problems.push(`Platform: ${(err as Error).message}`)
    }
    for (const mid of await activeMerchantIds()) {
      try {
        const r = await backupRestaurant(mid, trigger)
        restaurants++
        if (r.driveError && !problems.some((p) => p.startsWith('Drive:'))) problems.push(`Drive: ${r.driveError}`)
      } catch (err) {
        problems.push(`Restaurant ${mid.slice(0, 8)}: ${(err as Error).message}`)
      }
    }
    await prune().catch((err) => problems.push(`Clean-up: ${(err as Error).message}`))
    const message = problems.length ? problems.join(' · ') : `Platform and ${restaurants} restaurant${restaurants === 1 ? '' : 's'} backed up`
    updateSettings((s) => { s.lastRun = { at: new Date().toISOString(), ok: !problems.length, message } })
    return { ok: !problems.length, message }
  })
}

/* ---------- listing ---------- */

/** Backups on this server and in Google Drive, merged by file name, newest first. */
export async function listBackups(kind: BackupKind, merchantId: string | null) {
  const byName = new Map<string, BackupEntry>()
  for (const m of listLocal(kind, merchantId)) byName.set(m.name, { ...m, local: true, inDrive: !!m.driveFileId })
  let driveError: string | null = null
  if (driveConnected()) {
    try {
      for (const f of await listDrive(kind, merchantId)) {
        const known = byName.get(f.name)
        if (known) Object.assign(known, { inDrive: true, driveFileId: f.id })
        else byName.set(f.name, { name: f.name, kind, merchantId: f.merchantId, restaurant: null, createdAt: f.createdAt, size: f.size, trigger: f.trigger as BackupTrigger, driveFileId: f.id, driveError: null, local: false, inDrive: true })
      }
    } catch (err) {
      driveError = (err as Error).message
    }
  }
  return { backups: [...byName.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), driveError }
}

/** The backup file on this server, fetched from Google Drive first when only the Drive copy is left. */
export async function localFile(kind: BackupKind, merchantId: string | null, name: string) {
  const file = fileFor(kind, merchantId, name)
  if (fs.existsSync(file)) return file
  if (driveConnected()) {
    const match = (await listDrive(kind, merchantId)).find((f) => f.name === name)
    if (match) {
      await downloadFromDrive(match.id, file)
      writeMeta({ name, kind, merchantId, restaurant: null, createdAt: match.createdAt, size: fs.statSync(file).size, trigger: match.trigger as BackupTrigger, driveFileId: match.id, driveError: null })
      return file
    }
  }
  throw notFound('Backup not found')
}

/* ---------- restoring ---------- */

/**
 * Restores the whole platform. A safety backup of the current state is made first,
 * so a restore can always be undone by restoring that one.
 */
export function restorePlatform(name: string) {
  return exclusive('a platform restore', async () => {
    const file = await localFile('platform', null, name)
    const safety = await backupPlatform('before-restore')
    await restorePlatformBackup(file)
    return { restored: name, safetyBackup: safety.name }
  })
}

/** Restores one restaurant (after a safety backup of how it is now). */
export function restoreRestaurant(merchantId: string, name: string) {
  return exclusive('a restore', async () => {
    const file = await localFile('restaurant', merchantId, name)
    const safety = await backupRestaurant(merchantId, 'before-restore')
    const result = await restoreRestaurantBackup(merchantId, file)
    return { ...result, restored: name, safetyBackup: safety.name }
  })
}

/* ---------- removing ---------- */

export async function deleteBackup(kind: BackupKind, merchantId: string | null, name: string) {
  const meta = readMeta(kind, merchantId, name)
  let driveId = meta?.driveFileId ?? null
  if (!driveId && driveConnected()) driveId = (await listDrive(kind, merchantId).catch(() => [])).find((f) => f.name === name)?.id ?? null
  if (driveId) await deleteFromDrive(driveId)
  removeLocal(kind, merchantId, name)
}

/** Removes backups older than "keep days", on this server and in Google Drive. The newest backup is always kept. */
export async function prune() {
  const days = readSettings().keepDays
  const sweep = async (kind: BackupKind, merchantId: string | null) => {
    const local = listLocal(kind, merchantId)
    for (const m of local.slice(1)) if (isOlderThan(m.createdAt, days)) removeLocal(kind, merchantId, m.name)
    if (driveConnected()) {
      const drive = (await listDrive(kind, merchantId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      for (const f of drive.slice(1)) if (isOlderThan(f.createdAt, days)) await deleteFromDrive(f.id)
    }
  }
  await sweep('platform', null)
  for (const mid of restaurantDirs()) await sweep('restaurant', mid)
}
