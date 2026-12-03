import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { env } from '../../config/env'
import { prepareDatabase } from '../../database'
import { type BackupMeta, type BackupTrigger, fileFor, newName, writeMeta } from './backup.store'

const run = promisify(execFile)

/** pg_dump / pg_restore from PG_BIN, or from PATH. */
const pgTool = (name: 'pg_dump' | 'pg_restore') => (env.backup.pgBin ? path.join(env.backup.pgBin, name) : name)

async function tool(cmd: string, args: string[]) {
  try {
    await run(cmd, args, { maxBuffer: 64 * 1024 * 1024 })
  } catch (err) {
    const e = err as NodeJS.ErrnoException & { stderr?: string }
    if (e.code === 'ENOENT') throw new Error(`${path.basename(cmd)} was not found. Install the PostgreSQL client tools or set PG_BIN in .env.`)
    throw new Error(`${path.basename(cmd)} failed: ${(e.stderr || e.message).trim().split('\n').slice(-3).join(' ')}`)
  }
}

const uploadsDir = () => path.join(env.dataDir, 'uploads')

/**
 * Whole platform backup: every restaurant, plan, user and setting (pg_dump of the one database)
 * plus the uploaded images, in one .tar.gz.
 */
export async function createPlatformBackup(trigger: BackupTrigger): Promise<BackupMeta> {
  const name = newName('platform', null, 'platform', 'tar.gz')
  const target = fileFor('platform', null, name)
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'smartpos-backup-'))
  try {
    await tool(pgTool('pg_dump'), ['--format=custom', '--no-owner', '--no-acl', `--file=${path.join(work, 'database.dump')}`, `--dbname=${env.databaseUrl}`])
    fs.writeFileSync(path.join(work, 'manifest.json'), JSON.stringify({ format: 'smartpos-platform', version: 1, createdAt: new Date().toISOString() }))
    fs.mkdirSync(uploadsDir(), { recursive: true })
    await tool('tar', ['-czf', `${target}.part`, '-C', work, 'manifest.json', 'database.dump', '-C', env.dataDir, 'uploads'])
    fs.renameSync(`${target}.part`, target)
  } finally {
    fs.rmSync(work, { recursive: true, force: true })
    fs.rmSync(`${target}.part`, { force: true })
  }
  const meta: BackupMeta = { name, kind: 'platform', merchantId: null, restaurant: null, createdAt: new Date().toISOString(), size: fs.statSync(target).size, trigger, driveFileId: null, driveError: null }
  writeMeta(meta)
  return meta
}

/**
 * Puts the whole platform back as it was in the backup: database (pg_restore --clean) and images.
 * Afterwards the database is brought up to date again (newer migrations, default plans).
 */
export async function restorePlatformBackup(file: string) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'smartpos-restore-'))
  try {
    await tool('tar', ['-xzf', file, '-C', work])
    const manifest = JSON.parse(fs.readFileSync(path.join(work, 'manifest.json'), 'utf8'))
    if (manifest.format !== 'smartpos-platform') throw new Error('This is not a Smart POS platform backup')
    await tool(pgTool('pg_restore'), ['--clean', '--if-exists', '--no-owner', '--no-acl', '--single-transaction', `--dbname=${env.databaseUrl}`, path.join(work, 'database.dump')])
    // Images: swap the folder in one step, so a failure leaves the current images in place.
    const restored = path.join(work, 'uploads')
    if (fs.existsSync(restored)) {
      const current = uploadsDir()
      const old = `${current}.before-restore`
      fs.rmSync(old, { recursive: true, force: true })
      if (fs.existsSync(current)) fs.renameSync(current, old)
      fs.cpSync(restored, current, { recursive: true })
      fs.rmSync(old, { recursive: true, force: true })
    }
  } finally {
    fs.rmSync(work, { recursive: true, force: true })
  }
  await prepareDatabase()
}
