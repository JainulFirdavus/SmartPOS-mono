import { round2 } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, conflict, env, merchantId, notFound, paramId, parse, publish, randomToken, rooms, toCamel, updateSet } from '../../../core'
import { admin, anyScreen, pos } from '../lib/access'
import { outletOf } from '../lib/request'
import { db } from '../orders.db'

/** Tables, their QR codes and RFID cards. */
export async function tableRoutes(app: FastifyInstance) {
  app.get('/tables', anyScreen, async (req) => {
    const mid = merchantId(req)
    const a = req.auth!
    const outlet = a.typ === 'device' ? a.oid : a.oid ?? null
    const rows = await db.query(
      `SELECT t.*, b.id AS bill_id, b.guests, b.opened_at, b.version AS bill_version,
        (SELECT COALESCE(sum(oi.total),0) FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.bill_id = b.id AND o.status NOT IN ('pending','rejected','cancelled')) AS bill_total,
        (SELECT count(*)::int FROM orders o WHERE o.table_id = t.id AND o.status = 'pending') AS pending_orders,
        (SELECT count(*)::int FROM orders o WHERE o.bill_id = b.id AND o.status = 'ready') AS ready_orders
       FROM tables t LEFT JOIN bills b ON b.table_id = t.id AND b.status = 'open' AND NOT b.is_split
       WHERE t.merchant_id = $1 AND ($2::uuid IS NULL OR t.outlet_id = $2) ORDER BY t.area, t.sort_order, t.name`,
      [mid, outlet],
    )
    return rows.map((r) => ({ ...toCamel(r), billTotal: round2(r.bill_total), qrUrl: `${env.publicWebUrl}/table/${r.qr_token}` }))
  })

  /** Floor plan place: percent of the area's 3:2 floor (x / y = top-left corner; null = not placed). */
  const place = {
    planX: z.number().min(0).max(100).nullable(), planY: z.number().min(0).max(100).nullable(),
    planW: z.number().min(3).max(40), planH: z.number().min(3).max(60), shape: z.enum(['rect', 'round']),
  }
  const tableBody = z.object({ name: z.string().trim().min(1).max(30), area: z.string().trim().max(30).optional(), seats: z.number().int().min(1).max(50).optional(), outletId: z.string().uuid().optional(), rfidUid: z.string().max(64).nullish(), sortOrder: z.number().int().optional(), isActive: z.boolean().optional(), ...z.object(place).partial().shape })
  /** A table's key card must not also be a registered tab card. */
  const assertKeyFree = async (mid: string, uid: string | null | undefined) => {
    if (!uid) return
    const card = await db.maybeOne<{ label: string }>('SELECT label FROM rfid_cards WHERE merchant_id = $1 AND uid = $2', [mid, uid])
    if (card) throw conflict(`This card is already registered as the tab card ${card.label}`)
  }

  app.post('/tables', admin, async (req, reply) => {
    const mid = merchantId(req)
    const b = parse(tableBody, req.body)
    const oid = b.outletId ?? (await outletOf(req))
    const rfid = b.rfidUid?.replace(/[^0-9A-Za-z]/g, '').toUpperCase() || null
    await assertKeyFree(mid, rfid)
    const order = b.sortOrder ?? (await db.one<{ n: number }>('SELECT COALESCE(max(sort_order),0)+1 AS n FROM tables WHERE merchant_id = $1', [mid])).n
    const row = await db.one('INSERT INTO tables (merchant_id, outlet_id, name, area, seats, qr_token, rfid_uid, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *', [mid, oid, b.name, b.area ?? 'Main', b.seats ?? 4, randomToken(9), rfid, order])
    await publish('tables.changed', { merchantId: mid }, [rooms.merchant(mid)])
    reply.code(201)
    return { ...toCamel(row), qrUrl: `${env.publicWebUrl}/table/${row.qr_token}` }
  })

  /** Bulk-create tables "T1".."Tn" (onboarding). */
  app.post('/tables/bulk', admin, async (req) => {
    const mid = merchantId(req)
    const b = parse(z.object({ prefix: z.string().trim().max(10).default('T'), from: z.number().int().min(1).max(999), to: z.number().int().min(1).max(999), area: z.string().max(30).default('Main'), seats: z.number().int().min(1).max(50).default(4) }), req.body)
    if (b.to < b.from || b.to - b.from > 100) throw badRequest('Create up to 100 tables at a time')
    const oid = await outletOf(req)
    for (let n = b.from; n <= b.to; n++) {
      await db.query('INSERT INTO tables (merchant_id, outlet_id, name, area, seats, qr_token, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7)', [mid, oid, `${b.prefix}${n}`, b.area, b.seats, randomToken(9), n])
    }
    await publish('tables.changed', { merchantId: mid }, [rooms.merchant(mid)])
    return { ok: true, created: b.to - b.from + 1 }
  })

  app.put('/tables/:id', admin, async (req) => {
    const mid = merchantId(req)
    const b = parse(tableBody.partial(), req.body)
    if (b.rfidUid !== undefined) b.rfidUid = b.rfidUid?.replace(/[^0-9A-Za-z]/g, '').toUpperCase() || null
    await assertKeyFree(mid, b.rfidUid)
    const set = updateSet(b, 3)
    if (!set.count) throw badRequest('Nothing to update')
    const row = await db.maybeOne(`UPDATE tables SET ${set.sql} WHERE id = $1 AND merchant_id = $2 RETURNING *`, [paramId(req), mid, ...set.values])
    if (!row) throw notFound('Table not found')
    await db.query("UPDATE bills SET label = $2 WHERE table_id = $1 AND status = 'open'", [row.id, row.name])
    await publish('tables.changed', { merchantId: mid }, [rooms.merchant(mid)])
    return toCamel(row)
  })

  /** Floor plan editor: save the place of many tables at once. */
  app.post('/tables/layout', admin, async (req) => {
    const mid = merchantId(req)
    const { tables } = parse(z.object({ tables: z.array(z.object({ id: z.string().uuid(), ...place })).max(500) }), req.body)
    await db.tx(async (t) => {
      for (const p of tables) {
        await t.query('UPDATE tables SET plan_x = $3, plan_y = $4, plan_w = $5, plan_h = $6, shape = $7 WHERE id = $1 AND merchant_id = $2', [p.id, mid, p.planX, p.planY, p.planW, p.planH, p.shape])
      }
    })
    await publish('tables.changed', { merchantId: mid }, [rooms.merchant(mid)])
    return { ok: true, saved: tables.length }
  })

  app.post('/tables/:id/new-qr', admin, async (req) => {
    const mid = merchantId(req)
    const row = await db.maybeOne('UPDATE tables SET qr_token = $3 WHERE id = $1 AND merchant_id = $2 RETURNING *', [paramId(req), mid, randomToken(9)])
    if (!row) throw notFound('Table not found')
    return { ...toCamel(row), qrUrl: `${env.publicWebUrl}/table/${row.qr_token}` }
  })

  app.delete('/tables/:id', admin, async (req) => {
    const mid = merchantId(req)
    if (await db.maybeOne("SELECT 1 FROM bills WHERE table_id = $1 AND status = 'open'", [paramId(req)])) throw conflict('This table has an open bill. Close it first.')
    await db.query('DELETE FROM tables WHERE id = $1 AND merchant_id = $2', [paramId(req), mid])
    await publish('tables.changed', { merchantId: mid }, [rooms.merchant(mid)])
    return { ok: true }
  })

  /** RFID card tap on the POS: find the table/tab the card belongs to (POS RFID cards become table keys). */
  app.get('/tables/rfid/:uid', pos, async (req) => {
    const uid = (req.params as { uid: string }).uid.replace(/[^0-9A-Za-z]/g, '').toUpperCase()
    const row = await db.maybeOne('SELECT * FROM tables WHERE merchant_id = $1 AND rfid_uid = $2', [merchantId(req), uid])
    if (!row) throw notFound('This card is not linked to a table')
    return toCamel(row)
  })
}
