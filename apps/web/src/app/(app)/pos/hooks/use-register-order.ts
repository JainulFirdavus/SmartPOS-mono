'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { hasFeature } from '@rp/shared/features'
import { priceBill, round2, type PaymentMethod } from '@rp/shared/money'
import { useUI } from '@/components/ui'
import type { InvoiceView, StoreView } from '@/components/receipt'
import { money as fmtMoney } from '@/lib/format'
import { ordersEndpoints } from '@/services/endpoints'
import { openCashDrawer, printKitchenTicket, printReceipt } from '@/services/printing'
import type { TableRow } from '../components/tables-modal'
import type { CartLine, MenuItem } from '../cart.types'
import { salePrice } from '../cart.utils'
import type { Bill, Order, OrderItem, OrderType, PosModal } from '../pos.types'
import type { RegisterData } from './use-register-data'

/** A registered RFID tab card (Restaurant portal → Tables → RFID cards). */
export type TabCard = { id: string; label: string; color: string }
type CardTap = { kind: 'table'; table: { id: string } } | { kind: 'card'; card: TabCard; billId: string | null }

export type Payment = { method: PaymentMethod; paid: number; customerPhone?: string; customerName?: string }

/**
 * The order being rung up: the new items in the cart, the open bill it belongs to (or a table / takeaway),
 * discount and totals, and every action — send to kitchen, pay, switch table, accept QR orders, bill actions.
 */
export function useRegisterOrder(data: RegisterData, token: string) {
  const { toast, confirm } = useUI()
  const { boot, tables, call, refresh, loadBoot, printerMode } = data
  const settings = boot?.settings
  const [cart, setCart] = useState<CartLine[]>([])
  const [orderType, setOrderType] = useState<OrderType>('dine_in')
  const [billId, setBillId] = useState<string | null>(null)
  const [tableId, setTableId] = useState<string | null>(null)
  /** RFID tab card tapped for a new order (no bill yet): the first send opens the card's bill. */
  const [card, setCard] = useState<TabCard | null>(null)
  const [discount, setDiscount] = useState<{ type: 'percent' | 'amount'; value: number }>({ type: 'percent', value: 0 })
  const [modal, setModal] = useState<PosModal>(null)
  const [modItem, setModItem] = useState<MenuItem | null>(null)
  const [receipt, setReceipt] = useState<{ invoice: InvoiceView; store: StoreView } | null>(null)
  const [busy, setBusy] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)

  // New orders start as the restaurant's default type; a bill that was closed elsewhere is let go.
  useEffect(() => { if (settings && !cart.length && !billId) setOrderType(settings.defaultOrderType ?? 'dine_in') }, [settings?.defaultOrderType]) // eslint-disable-line react-hooks/exhaustive-deps
  // Checked only when fresh bills arrive, so a bill that was just created is not dropped before the reload.
  useEffect(() => { if (boot) setBillId((cur) => (cur && !boot.bills.some((b) => b.id === cur) ? null : cur)) }, [boot])

  /* ---- totals ---- */
  const money = useCallback((n: number) => fmtMoney(n, settings?.currency ?? 'MYR'), [settings?.currency])
  const bill = boot?.bills.find((b) => b.id === billId) ?? null
  const table = tables.find((t) => t.id === (bill?.tableId ?? tableId)) ?? null
  const cartSubtotal = round2(cart.reduce((s, l) => s + l.unit * l.qty, 0))
  const subtotal = round2(cartSubtotal + (bill?.subtotal ?? 0))
  const discountAmount = round2(Math.min(subtotal, discount.type === 'percent' ? (subtotal * discount.value) / 100 : discount.value))
  const preview = useMemo(() => settings ? priceBill(subtotal, { discount: discountAmount, paymentMethod: 'card' }, { taxRate: Number(settings.taxRate), taxLabel: settings.taxLabel, serviceChargeRate: Number(settings.serviceChargeRate), cashRounding: settings.cashRounding }) : null, [settings, subtotal, discountAmount])
  const itemCount = cart.reduce((s, l) => s + l.qty, 0) + (bill?.itemCount ?? 0)
  const contextLabel = bill ? bill.label : card ? card.label : tableId ? `Table ${tables.find((t) => t.id === tableId)?.name}` : orderType === 'takeaway' ? 'Takeaway' : orderType === 'delivery' ? 'Delivery' : 'No table'
  const crm = !!boot?.entitlements && hasFeature(boot.entitlements, 'crm')

  /* ---- cart ---- */
  const pushLine = (line: Omit<CartLine, 'key'>) => {
    const key = `${line.itemId ?? line.name}|${line.modifierIds.sort().join(',')}|${line.note}|${line.custom ? line.unit : ''}`
    setCart((c) => (c.some((l) => l.key === key) ? c.map((l) => (l.key === key ? { ...l, qty: l.qty + line.qty } : l)) : [...c, { ...line, key }]))
  }
  /** Tap on a dish: dishes with options open the options popup first. */
  const addItem = (i: MenuItem) => {
    if (!i.isAvailable) return toast(`${i.name} is sold out`, 'error')
    if (i.modifierGroupIds.length) return setModItem(i)
    pushLine({ itemId: i.id, name: i.name, unit: salePrice(i), qty: 1, modifierIds: [], modifierNames: [], note: '', emoji: i.emoji })
  }
  const addCustom = (name: string, price: number) => pushLine({ name, unit: price, qty: 1, modifierIds: [], modifierNames: [], note: '', custom: true, emoji: '🧾' })
  const setQty = (key: string, qty: number) => setCart((c) => (qty <= 0 ? c.filter((l) => l.key !== key) : c.map((l) => (l.key === key ? { ...l, qty } : l))))
  const reset = () => {
    setCart([])
    setBillId(null)
    setTableId(null)
    setCard(null)
    setDiscount({ type: 'percent', value: 0 })
    setOrderType(settings?.defaultOrderType ?? 'dine_in')
    setCartOpen(false)
  }
  const chooseType = (t: OrderType) => {
    setOrderType(t)
    if (t !== 'dine_in') setTableId(null)
  }
  const linesPayload = () => cart.map((l) => (l.custom ? { custom: true, name: l.name, price: l.unit, qty: l.qty, note: l.note || undefined } : { itemId: l.itemId, qty: l.qty, modifierIds: l.modifierIds, note: l.note || undefined }))

  /** Runs an action and shows its error as a toast. */
  const attempt = async (fn: () => Promise<unknown>) => {
    try { await fn() } catch (e) { toast((e as Error).message, 'error') }
  }

  /* ---- kitchen & payment ---- */
  /** Kitchen ticket on this computer's kitchen printer (desktop app), unless the server already prints tickets to a network printer. */
  const printKitchen = (o: Order | undefined) => {
    if (!o || !data.desktopKitchenPrinter || settings?.printer.kitchenMode === 'network') return
    const ticket = {
      number: o.number, channel: o.channel, orderType: o.type, tableName: o.tableName, customerName: o.customerName, note: o.note, createdAt: o.createdAt,
      items: o.items.filter((i) => i.qty > 0).map((i) => ({ name: i.name, qty: i.qty, modifiers: i.modifiers.map((m) => m.name), note: i.note })),
    }
    void printKitchenTicket('desktop', ticket, settings?.printer.width ?? 80).catch((e) => toast(`Kitchen printer: ${(e as Error).message}`, 'error'))
  }

  /** Sends the new round to the kitchen. Returns the bill the order joined. */
  const send = async (): Promise<Bill | null> => {
    if (!cart.length) return bill
    if (orderType === 'dine_in' && !bill && !tableId && !card) {
      setModal('tables')
      toast('Choose a table (or tap a card) for this dine-in order', 'info')
      return null
    }
    setBusy(true)
    try {
      const r = bill
        ? await call<{ bill: Bill; order?: Order }>(ordersEndpoints.billAction(bill.id, 'orders'), { body: { lines: linesPayload() } })
        : await call<{ bill: Bill; order?: Order }>(ordersEndpoints.orders, { body: { type: orderType, tableId: orderType === 'dine_in' && !card ? tableId : null, cardId: card?.id ?? null, lines: linesPayload() } })
      setCart([])
      setBillId(r.bill?.id ?? null)
      setTableId(null)
      setCard(null)
      toast(`Sent to kitchen${r.bill ? ` · ${r.bill.label}` : ''}`)
      printKitchen(r.order)
      await loadBoot()
      void data.loadTables()
      return r.bill
    } catch (e) {
      toast((e as Error).message, 'error')
      return null
    } finally {
      setBusy(false)
    }
  }

  /** Takeaway / delivery with a fresh cart pays in one step; otherwise the round is sent first and the bill is paid. */
  const openPay = async () => {
    if (!cart.length && !bill) return
    if ((bill || card || orderType === 'dine_in') && cart.length && !(await send())) return
    setModal('pay')
  }

  /** After payment: receipt, cash drawer, automatic printing, and "thank you" on the customer display. */
  const afterPaid = async (invoice: any, onSaleComplete: (invoice: any) => void) => {
    const s = settings!
    const store: StoreView = { storeName: s.storeName, address: s.address, phone: s.phone, taxLabel: s.taxLabel, taxNumber: s.taxNumber, receiptFooter: s.receiptFooter, currency: s.currency, paperWidth: s.printer.width }
    setModal(null)
    setReceipt({ invoice, store })
    reset()
    refresh()
    const kick = invoice.paymentMethod === 'cash' && s.printer.openDrawerOnCash
    if (kick) void call(ordersEndpoints.openDrawer, { body: { reason: 'sale', invoiceNumber: invoice.number, amount: Number(invoice.total) } }).catch(() => {})
    try {
      if (s.printer.autoPrint && printerMode !== 'browser' && printerMode !== 'network') {
        await printReceipt({ invoice: { ...invoice, cashierName: invoice.cashierName }, store, mode: printerMode, token, kickDrawer: kick, drawerPin: s.printer.drawerPin })
      } else if (kick) {
        // No receipt printed here, but the drawer still opens for cash (Bluetooth, USB or the desktop app).
        await openCashDrawer(printerMode, s.printer.drawerPin)
      }
    } catch (e) {
      toast(`Printer: ${(e as Error).message}`, 'error')
    }
    onSaleComplete(invoice)
  }

  const pay = async (p: Payment, onSaleComplete: (invoice: any) => void) => {
    try {
      const customer = { customerPhone: p.customerPhone, customerName: p.customerName }
      if (bill) {
        const fresh = boot!.bills.find((b) => b.id === bill.id)
        const inv = await call<any>(ordersEndpoints.billAction(bill.id, 'checkout'), { body: { paymentMethod: p.method, paid: p.paid, discount: discountAmount, version: fresh?.version, ...customer } })
        await afterPaid(inv, onSaleComplete)
      } else {
        const r = await call<{ invoice: any }>(ordersEndpoints.posSale, { body: { type: orderType === 'dine_in' ? 'takeaway' : orderType, lines: linesPayload(), discount: discountAmount, paymentMethod: p.method, paid: p.paid, ...customer } })
        await afterPaid(r.invoice, onSaleComplete)
      }
    } catch (e) {
      toast((e as Error).message, 'error')
      if (/changed meanwhile/.test((e as Error).message)) void loadBoot()
    }
  }

  const reprint = () => attempt(() => printReceipt({ invoice: receipt!.invoice as never, store: receipt!.store, mode: printerMode, token, reprint: true }))

  /* ---- tables & bills ---- */
  const pickTable = async (t: TableRow) => {
    setModal(null)
    setOrderType('dine_in')
    if (t.billId) {
      if (cart.length && billId && billId !== t.billId && !(await confirm({ title: 'Switch table?', message: 'Items not sent yet stay in the cart and will go to the new table.', confirmLabel: 'Switch' }))) return
      setBillId(t.billId)
      setTableId(null)
    } else {
      setBillId(null)
      setTableId(t.id)
    }
    setCard(null)
    setCartOpen(true)
  }
  const openBill = (b: Bill) => {
    setBillId(b.id)
    setTableId(null)
    setCard(null)
    setOrderType(b.type)
    setModal(null)
    setCartOpen(true)
  }
  /**
   * An RFID card tapped on the reader: a table's key card opens that table; a tab card opens its bill,
   * or starts a new order on the card. Items already in the cart go with it.
   */
  const tapCard = (uid: string) => attempt(async () => {
    const r = await call<CardTap>(ordersEndpoints.cardTap, { body: { uid } })
    if (r.kind === 'table') {
      const t = tables.find((x) => x.id === r.table.id)
      if (!t) throw new Error('That table is not in this outlet')
      return pickTable(t)
    }
    if (cart.length && billId && billId !== r.billId && !(await confirm({ title: `Switch to ${r.card.label}?`, message: 'Items not sent yet stay in the cart and will go to this card.', confirmLabel: 'Switch' }))) return
    setModal(null)
    setTableId(null)
    if (r.billId) {
      setBillId(r.billId)
      setCard(null)
      setOrderType(boot?.bills.find((b) => b.id === r.billId)?.type ?? 'dine_in')
      if (!boot?.bills.some((b) => b.id === r.billId)) await loadBoot()
      toast(`${r.card.label} · bill opened`)
    } else {
      setBillId(null)
      setCard(r.card)
      setOrderType('dine_in')
      toast(`${r.card.label} · new order`)
    }
    setCartOpen(true)
  })
  const mergeInto = (from: Bill) => attempt(async () => {
    await call(ordersEndpoints.billAction(bill!.id, 'merge'), { body: { fromBillId: from.id } })
    toast(`${from.label} merged`)
    setModal(null)
    refresh()
  })
  const moveTo = (t: TableRow) => attempt(async () => {
    await call(ordersEndpoints.bill(bill!.id), { method: 'PATCH', body: { tableId: t.id } })
    toast(`Moved to ${t.name}`)
    setModal(null)
    refresh()
  })
  const split = (items: { orderItemId: string; qty: number }[]) => attempt(async () => {
    const r = await call<{ target: Bill }>(ordersEndpoints.billAction(bill!.id, 'split'), { body: { items } })
    toast('Bill split')
    setModal(null)
    await loadBoot()
    setBillId(r.target.id)
  })
  const cancelBill = (reason: string) => attempt(async () => {
    await call(ordersEndpoints.billAction(bill!.id, 'cancel'), { body: { reason: reason || undefined } })
    toast('Bill cancelled')
    setModal(null)
    reset()
    refresh()
  })

  /* ---- QR / kiosk orders waiting for staff ---- */
  const accept = (o: Order) => attempt(async () => {
    const accepted = await call<Order>(ordersEndpoints.orderAction(o.id, 'accept'), { method: 'POST' })
    toast(`#${o.number} accepted`)
    printKitchen(accepted)
    refresh()
  })
  const reject = (o: Order) => attempt(async () => {
    await call(ordersEndpoints.orderAction(o.id, 'reject'), { body: { reason: 'Sorry, we cannot take this order right now' } })
    void loadBoot()
  })
  /** Lowers the quantity of a line already sent to the kitchen (0 removes it). */
  const voidLine = (item: OrderItem, qty: number) => attempt(async () => {
    await call(ordersEndpoints.orderItem(item.id), { method: 'PATCH', body: { qty } })
    void loadBoot()
  })

  return {
    settings, money, crm, bill, table, cart, orderType, chooseType, tableId, discount, setDiscount, modal, setModal, modItem, setModItem,
    receipt, setReceipt, busy, cartOpen, setCartOpen, cartSubtotal, subtotal, discountAmount, preview, itemCount, contextLabel,
    pushLine, addItem, addCustom, setQty, reset, send, openPay, pay, reprint,
    card, tapCard, pickTable, openBill, mergeInto, moveTo, split, cancelBill, accept, reject, voidLine,
  }
}

export type RegisterOrder = ReturnType<typeof useRegisterOrder>
