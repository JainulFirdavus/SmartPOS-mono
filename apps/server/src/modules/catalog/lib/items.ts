import { badRequest } from '../../../core'
import { db } from '../catalog.db'

export async function setItemGroups(mid: string, itemId: string, groupIds: string[] | undefined) {
  if (!groupIds) return
  await db.tx(async (t) => {
    await t.query('DELETE FROM item_modifier_groups WHERE item_id = $1', [itemId])
    for (const [i, gid] of groupIds.entries()) {
      const ok = await t.maybeOne('SELECT 1 FROM modifier_groups WHERE id = $1 AND merchant_id = $2', [gid, mid])
      if (ok) await t.query('INSERT INTO item_modifier_groups (item_id, group_id, sort_order) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [itemId, gid, i])
    }
  })
}

export async function checkCategory(mid: string, categoryId: string | null | undefined) {
  if (categoryId && !(await db.maybeOne('SELECT 1 FROM categories WHERE id = $1 AND merchant_id = $2', [categoryId, mid]))) throw badRequest('Category not found')
}
