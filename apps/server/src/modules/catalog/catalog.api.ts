import { round2 } from '@rp/shared'
import { z } from 'zod'
import { badRequest, conflict, notFound, parse, toCamel, updateSet } from '../../core'
import { db } from './catalog.db'
import { appearance, groupBodyForImport, itemBody, resolveBody, stockLines } from './catalog.schemas'
import type { ItemRow, ResolvedLine } from './catalog.types'
import { itemGroupLinks, menuChanged, modifierGroups } from './lib/menu'

/**
 * What other modules may ask of catalog. In the microservice version these were /internal/* HTTP calls;
 * here they are plain function calls.
 */

/** A new restaurant's menu profile (the slug is its guest menu address). */
export async function createRestaurant(input: { merchantId: string; slug: string; name: string }) {
  const b = parse(z.object({ merchantId: z.string().uuid(), slug: z.string(), name: z.string() }), input)
  await db.query('INSERT INTO restaurants (merchant_id, slug, name) VALUES ($1,$2,$3) ON CONFLICT (merchant_id) DO NOTHING', [b.merchantId, b.slug, b.name])
}

export async function renameRestaurant(merchantId: string, name: string) {
  const b = parse(z.object({ name: z.string().trim().min(1) }), { name })
  await db.query('UPDATE restaurants SET name = $2, updated_at = now() WHERE merchant_id = $1', [merchantId, b.name])
  await menuChanged(merchantId)
}

export type RestaurantSummary = { merchantId: string; slug: string; name: string; logoUrl: string | null; accentColor: string; currency: string; published?: boolean }

export async function getRestaurantSummary(merchantId: string): Promise<RestaurantSummary> {
  const r = await db.maybeOne('SELECT merchant_id, slug, name, logo_url, accent_color, currency FROM restaurants WHERE merchant_id = $1', [merchantId])
  if (!r) throw notFound('Restaurant not found')
  return toCamel(r)
}

export async function getRestaurantBySlug(slug: string): Promise<RestaurantSummary> {
  const r = await db.maybeOne('SELECT merchant_id, slug, name, logo_url, accent_color, currency, published FROM restaurants WHERE slug = $1', [slug])
  if (!r) throw notFound('Restaurant not found')
  return toCamel(r)
}

/** Clean-up when creating a restaurant failed half way. */
export async function removeMerchantCatalog(merchantId: string) {
  await db.query('DELETE FROM restaurants WHERE merchant_id = $1', [merchantId])
}

/** Prices cart lines from the catalogue (the client never decides prices) and validates modifiers. */
export async function resolveLines(input: z.input<typeof resolveBody>): Promise<{ lines: ResolvedLine[] }> {
  const b = parse(resolveBody, input)
  const channel = b.channel === 'MOBILE' ? 'POS' : b.channel
  const itemIds = [...new Set(b.lines.map((l) => l.itemId))]
  const items = await db.query<ItemRow>('SELECT * FROM items WHERE merchant_id = $1 AND id = ANY($2::uuid[])', [b.merchantId, itemIds.filter((x) => /^[0-9a-f-]{36}$/i.test(x))])
  const byId = new Map(items.map((i) => [i.id, i]))
  const groups = await modifierGroups(b.merchantId)
  const links = await itemGroupLinks(b.merchantId)
  const lines: ResolvedLine[] = b.lines.map((l) => {
    const item = byId.get(l.itemId)
    if (!item) throw badRequest('A dish in the order is no longer on the menu')
    if (!item.is_available) throw conflict(`${item.name} is sold out`)
    if (!item.channels.includes(channel)) throw badRequest(`${item.name} is not available here`)
    if (item.track_stock && item.stock < l.qty) throw conflict(item.stock > 0 ? `Only ${item.stock} × ${item.name} left` : `${item.name} is sold out`)
    const itemGroups = groups.filter((g) => (links.get(item.id) ?? []).includes(g.id))
    const chosen: ResolvedLine['modifiers'] = []
    for (const g of itemGroups) {
      const picked = g.modifiers.filter((m) => l.modifierIds.includes(m.id))
      if (picked.length < g.minSelect) throw badRequest(`Choose ${g.minSelect === 1 ? 'an option' : `${g.minSelect} options`} for "${g.name}" on ${item.name}`)
      if (picked.length > g.maxSelect) throw badRequest(`Choose at most ${g.maxSelect} for "${g.name}" on ${item.name}`)
      for (const m of picked) {
        if (!m.isAvailable) throw conflict(`${m.name} is not available right now`)
        chosen.push({ id: m.id, name: m.name, priceDelta: m.priceDelta })
      }
    }
    const unknown = l.modifierIds.filter((mid) => !chosen.some((c) => c.id === mid))
    if (unknown.length) throw badRequest(`Some options chosen for ${item.name} are no longer available`)
    const base = item.discount_percent ? round2((Number(item.price) * (100 - item.discount_percent)) / 100) : Number(item.price)
    const unit = round2(base + chosen.reduce((s, m) => s + m.priceDelta, 0))
    return { itemId: item.id, name: item.name, categoryId: item.category_id, qty: l.qty, basePrice: base, unitPrice: unit, modifiers: chosen, total: round2(unit * l.qty), cost: Number(item.cost) || 0, station: item.station, trackStock: item.track_stock, note: l.note ?? null }
  })
  return { lines }
}

/** All-or-nothing stock decrement for dishes that track stock. */
export async function reserveStock(input: z.input<typeof stockLines>) {
  const b = parse(stockLines, input)
  const changedItems = await db.tx(async (t) => {
    const touched: string[] = []
    for (const l of b.lines) {
      const r = await t.query('UPDATE items SET stock = stock - $3, is_available = CASE WHEN stock - $3 <= 0 THEN false ELSE is_available END WHERE id = $1 AND merchant_id = $2 AND track_stock AND stock >= $3 RETURNING id', [l.itemId, b.merchantId, l.qty])
      if (!r.length) {
        const item = await t.maybeOne('SELECT name, track_stock, stock FROM items WHERE id = $1', [l.itemId])
        if (item?.track_stock) throw conflict(`Not enough stock for ${item.name} (${item.stock} left)`)
      } else touched.push(l.itemId)
    }
    return touched
  })
  if (changedItems.length) await menuChanged(b.merchantId)
  return { ok: true }
}

/** Puts stock back (cancelled or reduced order lines). */
export async function releaseStock(input: z.input<typeof stockLines>) {
  const b = parse(stockLines, input)
  let touched = 0
  for (const l of b.lines) {
    const r = await db.query('UPDATE items SET stock = stock + $3, is_available = CASE WHEN stock + $3 > 0 THEN true ELSE is_available END WHERE id = $1 AND merchant_id = $2 AND track_stock RETURNING id', [l.itemId, b.merchantId, l.qty])
    touched += r.length
  }
  if (touched) await menuChanged(b.merchantId)
  return { ok: true }
}

/** Seeds a menu in one call (the demo seed and "import menu").
 */
export async function importMenu(input: unknown) {
  const b = parse(z.object({ merchantId: z.string().uuid(), categories: z.array(z.object({ name: z.string(), emoji: z.string().optional(), imageUrl: z.string().nullish(), items: z.array(itemBody.omit({ categoryId: true, modifierGroupIds: true }).extend({ modifierGroups: z.array(z.string()).optional() })) })), modifierGroups: z.array(groupBodyForImport).default([]), appearance: appearance.optional() }), input)
  const result = await db.tx(async (t) => {
    const groupIds = new Map<string, string>()
    for (const g of b.modifierGroups) {
      const row = await t.one('INSERT INTO modifier_groups (merchant_id, name, min_select, max_select) VALUES ($1,$2,$3,$4) RETURNING id', [b.merchantId, g.name, g.minSelect, g.maxSelect])
      for (const [i, m] of g.modifiers.entries()) await t.query('INSERT INTO modifiers (group_id, name, price_delta, sort_order) VALUES ($1,$2,$3,$4)', [row.id, m.name, m.priceDelta, i])
      groupIds.set(g.name, row.id)
    }
    let count = 0
    for (const [ci, c] of b.categories.entries()) {
      const cat = await t.one('INSERT INTO categories (merchant_id, name, emoji, image_url, sort_order) VALUES ($1,$2,$3,$4,$5) RETURNING id', [b.merchantId, c.name, c.emoji ?? '🍽️', c.imageUrl ?? null, ci])
      for (const [ii, it] of c.items.entries()) {
        const row = await t.one(
          'INSERT INTO items (merchant_id, category_id, name, description, price, price_max, price_unit, image_url, emoji, tags, is_chef_special, is_spicy, is_popular, is_vegetarian, discount_percent, station, sort_order, cost) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING id',
          [b.merchantId, cat.id, it.name, it.description ?? null, it.price, it.priceMax ?? null, it.priceUnit ?? 'ITEM', it.imageUrl ?? null, it.emoji ?? c.emoji ?? '🍽️', it.tags ?? [], !!it.isChefSpecial, !!it.isSpicy, !!it.isPopular, !!it.isVegetarian, it.discountPercent ?? null, it.station ?? 'kitchen', ii, it.cost ?? 0],
        )
        for (const [gi, gname] of (it.modifierGroups ?? []).entries()) {
          const gid = groupIds.get(gname)
          if (gid) await t.query('INSERT INTO item_modifier_groups (item_id, group_id, sort_order) VALUES ($1,$2,$3)', [row.id, gid, gi])
        }
        count++
      }
    }
    return count
  })
  if (b.appearance) {
    const set = updateSet(b.appearance, 2)
    if (set.count) await db.query(`UPDATE restaurants SET ${set.sql} WHERE merchant_id = $1`, [b.merchantId, ...set.values])
  }
  await menuChanged(b.merchantId)
  return { ok: true, items: result }
}
