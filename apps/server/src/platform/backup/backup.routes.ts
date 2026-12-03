import fs from 'node:fs'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { env } from '../../config/env'
import { actorName, merchantId, requireMerchant, requireSuperAdmin } from '../../core/auth'
import { badRequest } from '../../core/http/errors'
import { parse } from '../../core/http/validate'
import { recordAudit } from '../../modules/identity/identity.api'
import { publicSettings, updateSettings } from './backup.settings'
import {
  currentJob, deleteBackup, listBackups, localFile, restorePlatform, restoreRestaurant, runDaily, runPlatformBackup, runRestaurantBackup,
} from './backup.service'
import type { BackupKind } from './backup.store'
import { connectUrl, disconnect, driveConnected, finishConnect } from './google-drive'
import { merchantInfo } from './restaurant-backup'

const owner = { preHandler: requireMerchant({ roles: ['owner'] }) }
const superOnly = { preHandler: requireSuperAdmin }

const p = (req: FastifyRequest) => req.params as Record<string, string>
const ROUTE_UUID = z.string().uuid()

async function sendFile(reply: FastifyReply, kind: BackupKind, mid: string | null, name: string) {
  const file = await localFile(kind, mid, name)
  reply.header('content-type', 'application/gzip')
  reply.header('content-disposition', `attachment; filename="${name}"`)
  reply.header('content-length', fs.statSync(file).size)
  return reply.send(fs.createReadStream(file))
}

async function restaurantView(mid: string) {
  const { backups, driveError } = await listBackups('restaurant', mid)
  const s = publicSettings()
  return { backups, driveError, running: currentJob(), daily: { enabled: s.enabled, time: s.time, keepDays: s.keepDays }, drive: { connected: driveConnected() } }
}

/** Backups (/api/backup): daily backups to this server and Google Drive, and restoring them. */
export async function backupRoutes(app: FastifyInstance) {
  /* ---------- restaurant portal: the owner's own restaurant ---------- */

  app.get('/restaurant', owner, async (req) => restaurantView(merchantId(req)))

  app.post('/restaurant/run', owner, async (req) => {
    const mid = merchantId(req)
    const meta = await runRestaurantBackup(mid)
    await recordAudit({ merchantId: mid, actorName: actorName(req), action: 'backup.created', target: meta.name })
    return meta
  })

  app.get('/restaurant/files/:name', owner, async (req, reply) => sendFile(reply, 'restaurant', merchantId(req), p(req).name))

  app.post('/restaurant/files/:name/restore', owner, async (req) => {
    const mid = merchantId(req)
    const result = await restoreRestaurant(mid, p(req).name)
    await recordAudit({ merchantId: mid, actorName: actorName(req), action: 'backup.restored', target: p(req).name, meta: { safetyBackup: result.safetyBackup } })
    return result
  })

  /* ---------- super admin: the whole platform, settings, Google Drive, any restaurant ---------- */

  app.get('/super', superOnly, async () => {
    const { backups, driveError } = await listBackups('platform', null)
    return { settings: publicSettings(), backups, driveError, running: currentJob() }
  })

  app.put('/super/settings', superOnly, async (req) => {
    const b = parse(z.object({ enabled: z.boolean(), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM, e.g. 03:00'), keepDays: z.number().int().min(1).max(365) }), req.body)
    updateSettings((s) => Object.assign(s, b))
    return publicSettings()
  })

  /** "Back up now": the whole platform, or the same as the daily run (platform + every restaurant). */
  app.post('/super/run', superOnly, async (req) => {
    const { scope } = parse(z.object({ scope: z.enum(['platform', 'all']).default('all') }), req.body ?? {})
    const result = scope === 'platform' ? { ok: true, message: `Saved ${(await runPlatformBackup()).name}` } : await runDaily('manual')
    await recordAudit({ actorName: actorName(req), action: 'backup.created', target: scope })
    return result
  })

  app.get('/super/files/:name', superOnly, async (req, reply) => sendFile(reply, 'platform', null, p(req).name))

  app.post('/super/files/:name/restore', superOnly, async (req) => {
    parse(z.object({ confirm: z.literal('RESTORE', { message: 'Type RESTORE to confirm' }) }), req.body)
    const result = await restorePlatform(p(req).name)
    await recordAudit({ actorName: actorName(req), action: 'backup.platform_restored', target: p(req).name, meta: { safetyBackup: result.safetyBackup } })
    return result
  })

  app.delete('/super/files/:name', superOnly, async (req) => {
    await deleteBackup('platform', null, p(req).name)
    return { ok: true }
  })

  app.get('/super/restaurants/:mid', superOnly, async (req) => {
    const mid = parse(ROUTE_UUID, p(req).mid)
    return { restaurant: await merchantInfo(mid), ...(await restaurantView(mid)) }
  })

  app.post('/super/restaurants/:mid/run', superOnly, async (req) => runRestaurantBackup(parse(ROUTE_UUID, p(req).mid)))

  app.get('/super/restaurants/:mid/files/:name', superOnly, async (req, reply) => sendFile(reply, 'restaurant', parse(ROUTE_UUID, p(req).mid), p(req).name))

  app.post('/super/restaurants/:mid/files/:name/restore', superOnly, async (req) => {
    const mid = parse(ROUTE_UUID, p(req).mid)
    const result = await restoreRestaurant(mid, p(req).name)
    await recordAudit({ merchantId: mid, actorName: actorName(req), action: 'backup.restored', target: p(req).name, meta: { safetyBackup: result.safetyBackup } })
    return result
  })

  app.delete('/super/restaurants/:mid/files/:name', superOnly, async (req) => {
    await deleteBackup('restaurant', parse(ROUTE_UUID, p(req).mid), p(req).name)
    return { ok: true }
  })

  /* ---------- Google Drive ---------- */

  /** Starts "Connect Google Drive". `returnTo` is the page to come back to (same site only). */
  app.post('/super/drive/connect', superOnly, async (req) => {
    const { returnTo } = parse(z.object({ returnTo: z.string().url() }), req.body)
    if (!/^https?:\/\//.test(returnTo)) throw badRequest('Bad return address')
    try {
      return { url: connectUrl(returnTo) }
    } catch (err) {
      throw badRequest((err as Error).message)
    }
  })

  /** Google redirects the browser here after the super admin allows access (no token: the signed state proves it). */
  app.get('/drive/callback', async (req, reply) => {
    const q = req.query as { code?: string; state?: string; error?: string }
    const fallback = `${env.publicWebUrl}/super/backups`
    if (q.error || !q.code || !q.state) return reply.redirect(`${fallback}?drive=cancelled`)
    try {
      const back = await finishConnect(q.code, q.state)
      return reply.redirect(`${back}${back.includes('?') ? '&' : '?'}drive=connected`)
    } catch (err) {
      return reply.redirect(`${fallback}?drive=error&message=${encodeURIComponent((err as Error).message)}`)
    }
  })

  app.post('/super/drive/disconnect', superOnly, async (req) => {
    await disconnect()
    await recordAudit({ actorName: actorName(req), action: 'backup.drive_disconnected' })
    return publicSettings()
  })
}
