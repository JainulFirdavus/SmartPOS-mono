import { ADMIN_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { badRequest, merchantId, requireMerchant } from '../../../core'
import { db, UPLOAD_DIR } from '../catalog.db'
import multipart from '@fastify/multipart'
import fastifyStatic from '@fastify/static'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'

/** Menu image uploads (admin) and serving them (public, cached for 30 days) at /api/catalog/uploads/<merchant>/<file>. */
export async function uploadRoutes(app: FastifyInstance) {
  const admin = { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }

  await app.register(fastifyStatic, { root: UPLOAD_DIR, prefix: '/uploads/', decorateReply: false, maxAge: '30d', immutable: true })

  await app.register(multipart, { limits: { fileSize: 8 * 1024 * 1024, files: 1 } })
  app.post('/uploads', admin, async (req, reply) => {
    const mid = merchantId(req)
    const file = await req.file()
    if (!file) throw badRequest('Choose an image to upload')
    const ext = ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif', 'image/svg+xml': 'svg' } as Record<string, string>)[file.mimetype]
    if (!ext || ext === 'svg') throw badRequest('Upload a JPG, PNG, WebP, AVIF or GIF image')
    const dir = path.join(UPLOAD_DIR, mid)
    fs.mkdirSync(dir, { recursive: true })
    const name = `${crypto.randomUUID()}.${ext}`
    const target = path.join(dir, name)
    await pipeline(file.file, fs.createWriteStream(target))
    if (file.file.truncated) {
      fs.rmSync(target, { force: true })
      throw badRequest('Images must be 8 MB or smaller')
    }
    const size = fs.statSync(target).size
    await db.query('INSERT INTO uploads (merchant_id, file_name, mime, size) VALUES ($1,$2,$3,$4)', [mid, name, file.mimetype, size])
    reply.code(201)
    return { url: `/api/catalog/uploads/${mid}/${name}`, size }
  })
}
