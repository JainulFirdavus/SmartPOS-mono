import { type OrderStatus, round2 } from '@rp/shared'
import { conflict, notFound, type Tx, toCamel } from '../../../core'
import { db } from '../orders.db'
import type { CreateOrderInput } from '../orders.types'
import { ordersWithItems } from './orders'

/** The open (non-split) bill of a table, created if needed. Must run inside a transaction. */
export async function openBillForTable(t: Tx, mid: string, oid: string, tableId: string, openedBy: string, guests = 1) {
  const existing = await t.maybeOne('SELECT * FROM bills WHERE table_id = $1 AND status = $2 AND NOT is_split FOR UPDATE', [tableId, 'open'])
  if (existing) return existing
  const table = await t.maybeOne('SELECT * FROM tables WHERE id = $1 AND merchant_id = $2', [tableId, mid])
  if (!table) throw notFound('Table not found')
  const created = await t.maybeOne("INSERT INTO bills (merchant_id, outlet_id, table_id, label, type, guests, opened_by) VALUES ($1,$2,$3,$4,'dine_in',$5,$6) ON CONFLICT DO NOTHING RETURNING *", [mid, table.outlet_id ?? oid, tableId, table.name, guests, openedBy])
  if (created) return created
  // Another screen opened the table's bill at the same moment.
  const raced = await t.maybeOne("SELECT * FROM bills WHERE table_id = $1 AND status = 'open' AND NOT is_split FOR UPDATE", [tableId])
  if (!raced) throw conflict('The table changed meanwhile, please try again')
  return raced
}

/** The bill a new order joins: a given bill, the table's open bill, or a new takeaway bill. */
export async function attachBill(t: Tx, input: Pick<CreateOrderInput, 'mid' | 'oid' | 'type' | 'billId' | 'createdBy' | 'guests'>, number: string, table: any) {
  if (input.billId) {
    const bill = await t.maybeOne("SELECT * FROM bills WHERE id = $1 AND merchant_id = $2 AND status = 'open' FOR UPDATE", [input.billId, input.mid])
    if (!bill) throw conflict('This bill is already closed')
    return bill
  }
  if (table && input.type === 'dine_in') return openBillForTable(t, input.mid, input.oid, table.id, input.createdBy, input.guests ?? 1)
  return t.one('INSERT INTO bills (merchant_id, outlet_id, label, type, opened_by) VALUES ($1,$2,$3,$4,$5) RETURNING *', [input.mid, table?.outlet_id ?? input.oid, `${input.type === 'delivery' ? 'Delivery' : 'Takeaway'} #${number}`, input.type, input.createdBy])
}

export const BILLABLE: OrderStatus[] = ['accepted', 'preparing', 'ready', 'served', 'completed']

export async function billDetail(billId: string) {
  const bill = await db.maybeOne('SELECT b.*, c.name AS customer_name, c.phone AS customer_phone, c.points AS customer_points FROM bills b LEFT JOIN customers c ON c.id = b.customer_id WHERE b.id = $1', [billId])
  if (!bill) throw notFound('Bill not found')
  const orders = await ordersWithItems('o.bill_id = $1', [billId])
  const billable = orders.filter((o) => BILLABLE.includes(o.status))
  const subtotal = round2(billable.reduce((s, o) => s + o.items.reduce((x: number, i: any) => x + Number(i.total), 0), 0))
  const count = billable.reduce((s, o) => s + o.items.reduce((x: number, i: any) => x + i.qty, 0), 0)
  return { ...toCamel(bill), orders, subtotal, itemCount: count }
}
