import type { Channel, OrderType, PaymentMethod } from '@rp/shared'

/** One row of the settings table (snake_case, as stored). */
export type Settings = {
  merchant_id: string; store_name: string; address: string; phone: string; currency: string; timezone: string
  tax_rate: number; tax_label: string; tax_number: string; service_charge_rate: number; cash_rounding: boolean
  payment_methods: Record<string, boolean>; duitnow_qr_image: string; receipt_footer: string; ticker: string
  default_order_type: OrderType; qr_auto_accept: boolean; qr_require_name: boolean; qr_allow_takeaway: boolean
  kiosk_dine_in: boolean; kiosk_auto_accept: boolean; kiosk_quick_notes: string[]; custom_presets: { name: string; price?: number | null }[]; kiosk_layout: Record<string, unknown>; pos_theme: string; pos_layout: Record<string, unknown>
  appearance: { admin: { style: string; mode: string; accent: string }; pos: { style: string; mode: string; accent: string }; glassPopups?: boolean }
  kds: { colorBy: 'type' | 'channel' | 'station' | 'off'; itemFlow?: 'start_done' | 'done_only'; types: Record<string, string>; channels: Record<string, string>; stations?: { key: string; name: string; color: string }[] }
  printer: { mode: string; width: number; autoPrint: boolean; openDrawerOnCash: boolean; drawerPin: number; host: string; port: number; kitchenMode: string; kitchenHost: string; kitchenPort: number }
  loyalty: { enabled: boolean; pointsPerCurrency: number; redeemValue: number }
}

export type LineInput = { itemId?: string; qty: number; modifierIds?: string[]; note?: string | null; custom?: boolean; name?: string; price?: number }
export type OrderLine = { itemId: string | null; name: string; categoryId: string | null; qty: number; basePrice: number; unitPrice: number; modifiers: { id: string; name: string; priceDelta: number }[]; total: number; cost: number; station: string; trackStock: boolean; note: string | null; custom: boolean }

export type CreateOrderInput = {
  mid: string
  oid: string
  channel: Channel
  type: OrderType
  tableId?: string | null
  billId?: string | null
  /** RFID tab card: the order joins the card's open bill (opened if needed). */
  cardId?: string | null
  lines: OrderLine[]
  customerName?: string | null
  customerPhone?: string | null
  note?: string | null
  deviceId?: string | null
  createdBy: string
  accept: boolean
  guests?: number
}


export type CheckoutInput = { discount?: number; paymentMethod: PaymentMethod; paid?: number; version?: number; customerPhone?: string | null; customerName?: string | null; redeemPoints?: number }
