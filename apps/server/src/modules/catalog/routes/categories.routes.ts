import { ADMIN_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, merchantId, notFound, paramId, parse, requireMerchant, toCamel, updateSet } from '../../../core'
import { db } from '../catalog.db'
import { categoryBody } from '../catalog.schemas'
import { menuChanged } from '../lib/menu'

/** Menu categories: create, edit, delete, reorder. */
export async function categoryRoutes(app: FastifyInstance) {
  const admin = { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }

  app.post('/categories', admin, async (req, reply) => {
    const mid = merchantId(req)
    const body = parse(categoryBody, req.body)
    const order = body.sortOrder ?? (await db.one<{ n: number }>('SELECT COALESCE(max(sort_order), 0) + 1 AS n FROM categories WHERE merchant_id = $1', [mid])).n
    const row = await db.one('INSERT INTO categories (merchant_id, name, description, image_url, emoji, color, sort_order, is_visible) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *', [mid, body.name, body.description ?? null, body.imageUrl ?? null, body.emoji ?? '🍽️', body.color ?? '#f97316', order, body.isVisible ?? true])
    await menuChanged(mid)
    reply.code(201)
    return toCamel(row)
  })
  app.put('/categories/:id', admin, async (req) => {
    const mid = merchantId(req)
    const set = updateSet(parse(categoryBody.partial(), req.body), 3)
    if (!set.count) throw badRequest('Nothing to update')
    const row = await db.maybeOne(`UPDATE categories SET ${set.sql}, updated_at = now() WHERE id = $1 AND merchant_id = $2 RETURNING *`, [paramId(req), mid, ...set.values])
    if (!row) throw notFound('Category not found')
    await menuChanged(mid)
    return toCamel(row)
  })
  app.delete('/categories/:id', admin, async (req) => {
    const mid = merchantId(req)
    const q = req.query as { deleteItems?: string }
    await db.tx(async (t) => {
      if (q.deleteItems === '1') await t.query('DELETE FROM items WHERE category_id = $1 AND merchant_id = $2', [paramId(req), mid])
      const row = await t.maybeOne('DELETE FROM categories WHERE id = $1 AND merchant_id = $2 RETURNING id', [paramId(req), mid])
      if (!row) throw notFound('Category not found')
    })
    await menuChanged(mid)
    return { ok: true }
  })
  app.post('/categories/reorder', admin, async (req) => {
    const mid = merchantId(req)
    const { ids } = parse(z.object({ ids: z.array(z.string().uuid()).max(500) }), req.body)
    await db.tx(async (t) => {
      for (const [i, cid] of ids.entries()) await t.query('UPDATE categories SET sort_order = $3 WHERE id = $1 AND merchant_id = $2', [cid, mid, i])
    })
    await menuChanged(mid)
    return { ok: true }
  })
}
