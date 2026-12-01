import { publish, rooms } from '../../../core'
import { billDetail } from './bills'
import { orderWithItems } from './orders'

/** Rooms every order/bill event goes to: the restaurant (admin dashboards) and the outlet (its screens). */
export const scope = (mid: string, oid: string) => [rooms.merchant(mid), rooms.outlet(oid)]

/** Tells every screen of the outlet that a bill changed. */
export async function billChanged(mid: string, oid: string, billId: string) {
  const bill = await billDetail(billId).catch(() => null)
  await publish('bill.changed', { merchantId: mid, billId, bill }, scope(mid, oid))
}

/** Tells the outlet's screens and the guest's tracking page that an order changed. */
export async function orderUpdated(mid: string, orderId: string, type = 'order.updated') {
  const full = await orderWithItems(orderId)
  await publish(type, { merchantId: mid, order: full }, [...scope(mid, full.outletId), rooms.track(full.trackingToken)])
  if (full.billId) await billChanged(mid, full.outletId, full.billId)
  return full
}
