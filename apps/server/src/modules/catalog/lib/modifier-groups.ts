import { z } from 'zod'
import { badRequest, notFound } from '../../../core'
import { db } from '../catalog.db'
import { groupBody } from '../catalog.schemas'

/** Creates or updates a modifier group and its options in one transaction. */
export async function saveGroup(mid: string, gid: string | null, body: z.infer<typeof groupBody>) {
  if (body.minSelect > body.maxSelect) throw badRequest('Minimum cannot be more than maximum')
  return db.tx(async (t) => {
    const g = gid
      ? await t.maybeOne('UPDATE modifier_groups SET name = $3, min_select = $4, max_select = $5, sort_order = COALESCE($6, sort_order) WHERE id = $1 AND merchant_id = $2 RETURNING *', [gid, mid, body.name, body.minSelect, body.maxSelect, body.sortOrder ?? null])
      : await t.one('INSERT INTO modifier_groups (merchant_id, name, min_select, max_select, sort_order) VALUES ($1,$2,$3,$4,$5) RETURNING *', [mid, body.name, body.minSelect, body.maxSelect, body.sortOrder ?? 0])
    if (!g) throw notFound('Modifier group not found')
    const keep = body.modifiers.map((m) => m.id).filter(Boolean)
    await t.query('DELETE FROM modifiers WHERE group_id = $1 AND NOT (id = ANY($2::uuid[]))', [g.id, keep])
    for (const [i, m] of body.modifiers.entries()) {
      if (m.id) await t.query('UPDATE modifiers SET name = $3, price_delta = $4, is_available = $5, sort_order = $6 WHERE id = $1 AND group_id = $2', [m.id, g.id, m.name, m.priceDelta, m.isAvailable ?? true, i])
      else await t.query('INSERT INTO modifiers (group_id, name, price_delta, is_available, sort_order) VALUES ($1,$2,$3,$4,$5)', [g.id, m.name, m.priceDelta, m.isAvailable ?? true, i])
    }
    return g
  })
}
