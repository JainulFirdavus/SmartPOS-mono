import { db } from '../orders.db'

const secs = (v: unknown) => Math.round(Number(v ?? 0))

/**
 * Kitchen times in a period. "Received" is when the kitchen got the order (accepted, or created when sent straight
 * to the kitchen); "wait" is received → started; "cook" is started (or received, if never started) → done.
 */
export async function kitchenTimes(mid: string, from: Date, to: Date, outletId?: string | null) {
  const p = [mid, from, to, outletId ?? null]
  const items = `FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.merchant_id = $1 AND o.created_at BETWEEN $2 AND $3 AND ($4::uuid IS NULL OR o.outlet_id = $4) AND i.qty > 0 AND i.kds_done_at IS NOT NULL`
  const received = 'COALESCE(o.accepted_at, o.created_at)'
  const [stations, dishes, orders, totals] = await Promise.all([
    db.query(`SELECT i.station, count(*)::int AS items, sum(i.qty)::int AS qty,
        avg(extract(epoch FROM i.kds_started_at - ${received})) FILTER (WHERE i.kds_started_at IS NOT NULL) AS wait,
        avg(extract(epoch FROM i.kds_done_at - COALESCE(i.kds_started_at, ${received}))) AS cook,
        max(extract(epoch FROM i.kds_done_at - ${received})) AS slowest
      ${items} GROUP BY 1 ORDER BY items DESC`, p),
    db.query(`SELECT i.name, i.station, count(*)::int AS times, sum(i.qty)::int AS qty,
        avg(extract(epoch FROM i.kds_done_at - COALESCE(i.kds_started_at, ${received}))) AS cook
      ${items} GROUP BY 1, 2 ORDER BY cook DESC LIMIT 25`, p),
    db.query(`SELECT o.id, o.number, o.type, o.channel, o.table_name, o.status, ${received} AS received_at, o.kitchen_started_at, o.ready_at, o.served_at,
        (SELECT json_agg(json_build_object('name', i.name, 'qty', i.qty, 'station', i.station, 'startedAt', i.kds_started_at, 'startedBy', i.kds_started_by, 'doneAt', i.kds_done_at, 'doneBy', i.kds_done_by) ORDER BY i.created_at)
           FROM order_items i WHERE i.order_id = o.id AND i.qty > 0) AS items
      FROM orders o WHERE o.merchant_id = $1 AND o.created_at BETWEEN $2 AND $3 AND ($4::uuid IS NULL OR o.outlet_id = $4)
        AND o.status IN ('accepted','preparing','ready','served','completed')
      ORDER BY o.created_at DESC LIMIT 100`, p),
    db.one(`SELECT count(*)::int AS orders,
        avg(extract(epoch FROM o.ready_at - COALESCE(o.accepted_at, o.created_at))) FILTER (WHERE o.ready_at IS NOT NULL) AS to_ready,
        avg(extract(epoch FROM o.kitchen_started_at - COALESCE(o.accepted_at, o.created_at))) FILTER (WHERE o.kitchen_started_at IS NOT NULL) AS to_start,
        avg(extract(epoch FROM o.served_at - o.ready_at)) FILTER (WHERE o.served_at IS NOT NULL AND o.ready_at IS NOT NULL) AS to_serve,
        count(*) FILTER (WHERE o.ready_at - COALESCE(o.accepted_at, o.created_at) > interval '20 minutes')::int AS late
      FROM orders o WHERE o.merchant_id = $1 AND o.created_at BETWEEN $2 AND $3 AND ($4::uuid IS NULL OR o.outlet_id = $4) AND o.status IN ('accepted','preparing','ready','served','completed')`, p),
  ])
  return {
    totals: { orders: totals.orders, late: totals.late, toStart: secs(totals.to_start), toReady: secs(totals.to_ready), toServe: secs(totals.to_serve) },
    stations: stations.map((x) => ({ station: x.station, items: x.items, qty: x.qty, wait: secs(x.wait), cook: secs(x.cook), slowest: secs(x.slowest) })),
    dishes: dishes.map((x) => ({ name: x.name, station: x.station, times: x.times, qty: x.qty, cook: secs(x.cook) })),
    orders: orders.map((o) => ({ id: o.id, number: o.number, type: o.type, channel: o.channel, tableName: o.table_name, status: o.status, receivedAt: o.received_at, startedAt: o.kitchen_started_at, readyAt: o.ready_at, servedAt: o.served_at, items: o.items ?? [] })),
  }
}
