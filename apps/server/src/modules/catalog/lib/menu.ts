import type { Channel } from '@rp/shared'
import { publish, rooms, rowsToCamel, toCamel } from '../../../core'
import { db } from '../catalog.db'

export async function slugOf(mid: string) {
  return (await db.maybeOne<{ slug: string }>('SELECT slug FROM restaurants WHERE merchant_id = $1', [mid]))?.slug
}

export async function menuChanged(mid: string) {
  const slug = await slugOf(mid)
  await publish('menu.changed', { merchantId: mid, slug }, [rooms.merchant(mid), ...(slug ? [rooms.menu(slug)] : [])])
}

export type ItemRow = Record<string, any> & { id: string; category_id: string | null; price: number; discount_percent: number | null; channels: string[] }
export type GroupRow = { id: string; name: string; min_select: number; max_select: number; sort_order: number; modifiers: { id: string; name: string; priceDelta: number; isAvailable: boolean }[] }

export async function modifierGroups(mid: string) {
  const groups = await db.query<GroupRow>(
    `SELECT g.*, COALESCE(json_agg(json_build_object('id', m.id, 'name', m.name, 'priceDelta', m.price_delta, 'isAvailable', m.is_available) ORDER BY m.sort_order, m.name) FILTER (WHERE m.id IS NOT NULL), '[]') AS modifiers
     FROM modifier_groups g LEFT JOIN modifiers m ON m.group_id = g.id WHERE g.merchant_id = $1 GROUP BY g.id ORDER BY g.sort_order, g.name`,
    [mid],
  )
  return groups.map((g) => ({ id: g.id, name: g.name, minSelect: g.min_select, maxSelect: g.max_select, sortOrder: g.sort_order, modifiers: g.modifiers.map((m) => ({ ...m, priceDelta: Number(m.priceDelta) })) }))
}

export async function itemGroupLinks(mid: string) {
  const links = await db.query<{ item_id: string; group_id: string }>('SELECT l.item_id, l.group_id FROM item_modifier_groups l JOIN items i ON i.id = l.item_id WHERE i.merchant_id = $1 ORDER BY l.sort_order', [mid])
  const map = new Map<string, string[]>()
  for (const l of links) map.set(l.item_id, [...(map.get(l.item_id) ?? []), l.group_id])
  return map
}

/** Full menu tree. `channel` limits items to that sales channel and hides unavailable categories. */
export async function menuTree(mid: string, opts: { channel?: Channel | 'ALL'; includeHidden?: boolean } = {}) {
  const [categories, items, groups, links] = await Promise.all([
    db.query('SELECT * FROM categories WHERE merchant_id = $1 ORDER BY sort_order, name', [mid]),
    db.query<ItemRow>('SELECT * FROM items WHERE merchant_id = $1 ORDER BY sort_order, name', [mid]),
    modifierGroups(mid),
    itemGroupLinks(mid),
  ])
  const channel = opts.channel && opts.channel !== 'ALL' ? (opts.channel === 'MOBILE' ? 'POS' : opts.channel) : null
  const shown = items.filter((i) => !channel || i.channels.includes(channel))
  const toItem = (i: ItemRow) => ({ ...toCamel(i), price: Number(i.price), priceMax: i.price_max == null ? null : Number(i.price_max), modifierGroupIds: links.get(i.id) ?? [] })
  const cats = categories
    .filter((c) => opts.includeHidden || c.is_visible)
    .map((c) => ({ ...toCamel(c), items: shown.filter((i) => i.category_id === c.id).map(toItem) }))
  const uncategorised = shown.filter((i) => !i.category_id).map(toItem)
  if (uncategorised.length) cats.push({ id: 'uncategorised', name: 'Other', description: null, imageUrl: null, emoji: '🍽️', color: '#94a3b8', sortOrder: 9999, isVisible: true, items: uncategorised } as never)
  return { categories: cats, modifierGroups: groups }
}

export async function activePromotions(mid: string, where: 'menu' | 'display' | 'kiosk') {
  return rowsToCamel(
    await db.query(
      `SELECT * FROM promotions WHERE merchant_id = $1 AND is_active AND ${where === 'menu' ? 'show_on_menu' : where === 'kiosk' ? 'show_on_kiosk' : 'show_on_display'}
       AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at >= now()) ORDER BY sort_order, created_at`,
      [mid],
    ),
  )
}
