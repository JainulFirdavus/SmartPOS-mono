import { round2 } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, conflict, merchantId, notFound, paramId, parse, publish, rooms, toCamel, updateSet } from '../../../core'
import { admin, anyScreen, pos } from '../lib/access'
import { db } from '../orders.db'

/** Card numbers as the reader types them ("04:A3:1B…", "0004 5521") become one form: 04A31B…, 00045521. */
export const normUid = (uid: string | null | undefined) => String(uid ?? '').replace(/[^0-9A-Za-z]/g, '').toUpperCase()

const cardBody = z.object({ uid: z.string().trim().min(4).max(64), label: z.string().trim().min(1).max(30), color: z.string().max(20).optional(), isActive: z.boolean().optional() })

/** A card number may belong to one tab card or one table, not both. */
async function assertUidFree(mid: string, uid: string, cardId?: string) {
  if (uid.length < 4) throw badRequest('That card number is too short')
  const table = await db.maybeOne<{ name: string }>('SELECT name FROM tables WHERE merchant_id = $1 AND rfid_uid = $2', [mid, uid])
  if (table) throw conflict(`This card is already the key of table ${table.name}`)
  const card = await db.maybeOne<{ id: string; label: string }>('SELECT id, label FROM rfid_cards WHERE merchant_id = $1 AND uid = $2', [mid, uid])
  if (card && card.id !== cardId) throw conflict(`This card is already registered as ${card.label}`)
}

const changed = (mid: string) => publish('cards.changed', { merchantId: mid }, [rooms.merchant(mid)])

/** RFID tab cards: register cards in the Restaurant portal; on the POS a tap opens the card's bill. */
export async function cardRoutes(app: FastifyInstance) {
  app.get('/cards', anyScreen, async (req) => {
    const rows = await db.query(
      `SELECT c.*, b.id AS bill_id, b.opened_at,
        (SELECT COALESCE(sum(oi.total),0) FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.bill_id = b.id AND o.status NOT IN ('pending','rejected','cancelled')) AS bill_total
       FROM rfid_cards c LEFT JOIN bills b ON b.card_id = c.id AND b.status = 'open' AND NOT b.is_split
       WHERE c.merchant_id = $1 ORDER BY c.label`,
      [merchantId(req)],
    )
    return rows.map((r) => ({ ...toCamel(r), billTotal: round2(r.bill_total) }))
  })

  app.post('/cards', admin, async (req, reply) => {
    const mid = merchantId(req)
    const b = parse(cardBody, req.body)
    const uid = normUid(b.uid)
    await assertUidFree(mid, uid)
    const row = await db.one('INSERT INTO rfid_cards (merchant_id, uid, label, color, is_active) VALUES ($1,$2,$3,$4,$5) RETURNING *', [mid, uid, b.label, b.color ?? '#f97316', b.isActive ?? true])
    await changed(mid)
    reply.code(201)
    return toCamel(row)
  })

  app.put('/cards/:id', admin, async (req) => {
    const mid = merchantId(req)
    const b = parse(cardBody.partial(), req.body)
    if (b.uid !== undefined) {
      b.uid = normUid(b.uid)
      await assertUidFree(mid, b.uid, paramId(req))
    }
    const set = updateSet(b, 3)
    if (!set.count) throw badRequest('Nothing to update')
    const row = await db.maybeOne(`UPDATE rfid_cards SET ${set.sql} WHERE id = $1 AND merchant_id = $2 RETURNING *`, [paramId(req), mid, ...set.values])
    if (!row) throw notFound('Card not found')
    if (b.label) await db.query("UPDATE bills SET label = $2 WHERE card_id = $1 AND status = 'open' AND table_id IS NULL", [row.id, row.label])
    await changed(mid)
    return toCamel(row)
  })

  app.delete('/cards/:id', admin, async (req) => {
    const mid = merchantId(req)
    if (await db.maybeOne("SELECT 1 FROM bills WHERE card_id = $1 AND merchant_id = $2 AND status = 'open'", [paramId(req), mid])) throw conflict('This card has an open bill. Pay or close it first.')
    await db.query('DELETE FROM rfid_cards WHERE id = $1 AND merchant_id = $2', [paramId(req), mid])
    await changed(mid)
    return { ok: true }
  })

  /**
   * A card tapped on the POS. A table's key card opens that table; a tab card opens its bill,
   * or (no bill yet) tells the POS to start a new order on the card.
   */
  app.post('/cards/tap', pos, async (req) => {
    const mid = merchantId(req)
    const uid = normUid(parse(z.object({ uid: z.string().max(80) }), req.body).uid)
    if (uid.length < 4) throw badRequest('That card could not be read. Tap it again.')
    const table = await db.maybeOne('SELECT * FROM tables WHERE merchant_id = $1 AND rfid_uid = $2', [mid, uid])
    if (table) return { kind: 'table' as const, table: toCamel(table) }
    const card = await db.maybeOne('SELECT * FROM rfid_cards WHERE merchant_id = $1 AND uid = $2', [mid, uid])
    if (!card) throw notFound(`Card ${uid} is not registered. Add it in Restaurant portal → Tables → RFID cards.`)
    if (!card.is_active) throw badRequest(`${card.label} is turned off`)
    const bill = await db.maybeOne<{ id: string }>("SELECT id FROM bills WHERE card_id = $1 AND status = 'open' AND NOT is_split", [card.id])
    return { kind: 'card' as const, card: toCamel(card), billId: bill?.id ?? null }
  })
}
