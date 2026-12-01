/* ---- Orders ---- */

export type Channel = 'POS' | 'QR' | 'KIOSK' | 'MOBILE'
export type OrderType = 'dine_in' | 'takeaway' | 'delivery'
export type OrderStatus = 'pending' | 'accepted' | 'preparing' | 'ready' | 'served' | 'completed' | 'rejected' | 'cancelled'
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Waiting for confirmation',
  accepted: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready',
  served: 'Served',
  completed: 'Completed',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}
export const CHANNEL_LABELS: Record<Channel, string> = { POS: 'POS', QR: 'QR order', KIOSK: 'Kiosk', MOBILE: 'Mobile POS' }
export const ORDER_TYPE_LABELS: Record<OrderType, string> = { dine_in: 'Dine-in', takeaway: 'Takeaway', delivery: 'Delivery' }
