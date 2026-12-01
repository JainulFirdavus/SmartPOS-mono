import { ADMIN_ROLES, POS_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, merchantId, notFound, paramId, parse, requireMerchant, rowsToCamel, toCamel, updateSet } from '../../../core'
import { assertFeature } from '../../billing/plan-guard'
import { db } from '../catalog.db'
import { itemBody } from '../catalog.schemas'
import { checkCategory, setItemGroups } from '../lib/items'
import { menuChanged } from '../lib/menu'

/** Dishes: create, edit, delete, reorder, sold out ("86"), stock and the inventory list. */
export async function itemRoutes(app: FastifyInstance) {
  const admin = { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }

  app.post('/items', admin, async (req, reply) => {
    const mid = merchantId(req)
    const { modifierGroupIds, ...body } = parse(itemBody, req.body)
    await checkCategory(mid, body.categoryId)
    const order = body.sortOrder ?? (await db.one<{ n: number }>('SELECT COALESCE(max(sort_order), 0) + 1 AS n FROM items WHERE merchant_id = $1 AND category_id IS NOT DISTINCT FROM $2', [mid, body.categoryId ?? null])).n
    const data = { merchantId: mid, ...body, sortOrder: order, sku: body.sku || null }
    const cols = Object.keys(data).map((k) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`))
    const row = await db.one(`INSERT INTO items (${cols.join(',')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, Object.values(data))
    await setItemGroups(mid, row.id, modifierGroupIds)
    await menuChanged(mid)
    reply.code(201)
    return toCamel(row)
  })
  app.put('/items/:id', admin, async (req) => {
    const mid = merchantId(req)
    const { modifierGroupIds, ...body } = parse(itemBody.partial(), req.body)
    await checkCategory(mid, body.categoryId)
    if (body.sku === '') body.sku = null
    const set = updateSet(body, 3)
    let row
    if (set.count) row = await db.maybeOne(`UPDATE items SET ${set.sql}, updated_at = now() WHERE id = $1 AND merchant_id = $2 RETURNING *`, [paramId(req), mid, ...set.values])
    else row = await db.maybeOne('SELECT * FROM items WHERE id = $1 AND merchant_id = $2', [paramId(req), mid])
    if (!row) throw notFound('Dish not found')
    await setItemGroups(mid, row.id, modifierGroupIds)
    await menuChanged(mid)
    return toCamel(row)
  })
  app.delete('/items/:id', admin, async (req) => {
    const mid = merchantId(req)
    const row = await db.maybeOne('DELETE FROM items WHERE id = $1 AND merchant_id = $2 RETURNING id', [paramId(req), mid])
    if (!row) throw notFound('Dish not found')
    await menuChanged(mid)
    return { ok: true }
  })
  app.post('/items/reorder', admin, async (req) => {
    const mid = merchantId(req)
    const { ids } = parse(z.object({ ids: z.array(z.string().uuid()).max(2000) }), req.body)
    await db.tx(async (t) => {
      for (const [i, iid] of ids.entries()) await t.query('UPDATE items SET sort_order = $3 WHERE id = $1 AND merchant_id = $2', [iid, mid, i])
    })
    await menuChanged(mid)
    return { ok: true }
  })

  /** POS staff can mark a dish sold out ("86") without admin access. */
  app.patch('/items/:id/availability', { preHandler: requireMerchant({ roles: [...POS_ROLES, 'kitchen'] }) }, async (req) => {
    const mid = merchantId(req)
    const { isAvailable } = parse(z.object({ isAvailable: z.boolean() }), req.body)
    const row = await db.maybeOne('UPDATE items SET is_available = $3, updated_at = now() WHERE id = $1 AND merchant_id = $2 RETURNING *', [paramId(req), mid, isAvailable])
    if (!row) throw notFound('Dish not found')
    await menuChanged(mid)
    return toCamel(row)
  })

  app.patch('/items/:id/stock', admin, async (req) => {
    const mid = merchantId(req)
    const { adjust, set } = parse(z.object({ adjust: z.number().int().optional(), set: z.number().int().optional() }), req.body)
    if (adjust === undefined && set === undefined) throw badRequest('Give a stock adjustment')
    const row = await db.maybeOne(
      set !== undefined ? 'UPDATE items SET stock = $3, track_stock = true, updated_at = now() WHERE id = $1 AND merchant_id = $2 RETURNING *' : 'UPDATE items SET stock = stock + $3, track_stock = true, updated_at = now() WHERE id = $1 AND merchant_id = $2 RETURNING *',
      [paramId(req), mid, set ?? adjust],
    )
    if (!row) throw notFound('Dish not found')
    await menuChanged(mid)
    return toCamel(row)
  })

  app.get('/inventory', admin, async (req) => {
    const mid = merchantId(req)
    await assertFeature(req, 'inventory', 'Inventory needs the Inventory Premium add-on.')
    return rowsToCamel(await db.query('SELECT i.id, i.name, i.sku, i.stock, i.low_stock, i.track_stock, i.cost, i.price, c.name AS category_name FROM items i LEFT JOIN categories c ON c.id = i.category_id WHERE i.merchant_id = $1 ORDER BY (i.track_stock AND i.stock <= i.low_stock) DESC, i.name', [mid]))
  })
}
