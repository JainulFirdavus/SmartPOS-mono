'use client'

import { useCallback, useEffect } from 'react'
import type { PaymentMethod } from '@rp/shared/money'
import { desktop } from '@/services/desktop'
import type { RegisterData } from './use-register-data'
import type { RegisterOrder } from './use-register-order'

/**
 * Mirrors this register's order to its paired customer display (code = first 8 characters of the device id):
 * the lines and totals, "please pay" prompts, and "thank you" after a sale.
 */
export function useCustomerDisplay(data: RegisterData, order: RegisterOrder, deviceId?: string) {
  const { socketRef, displayRequest, me } = data
  const { bill, cart, subtotal, discountAmount, preview, settings, table, orderType } = order
  const code = deviceId?.slice(0, 8)

  // In the desktop app, the customer display on the second monitor joins this POS by itself.
  useEffect(() => { if (code) void desktop()?.setDisplayCode(code).catch(() => {}) }, [code])

  const push = () => {
    if (!code || !socketRef.current) return
    const sent = (bill?.orders ?? []).filter((o) => !['rejected', 'cancelled', 'pending'].includes(o.status)).flatMap((o) => o.items.filter((i) => i.qty > 0).map((i) => ({ id: i.id, name: i.name, qty: i.qty, price: Number(i.unitPrice) })))
    const pending = cart.map((l) => ({ id: l.key, name: l.name, qty: l.qty, price: l.unit, emoji: l.emoji }))
    const label = bill?.label ?? (table ? `Table ${table.name}` : orderType === 'takeaway' ? 'Takeaway' : '')
    socketRef.current.emit('cart:update', { code, payload: { items: [...sent, ...pending], subtotal, discount: discountAmount, tax: preview?.tax ?? 0, taxLabel: settings?.taxLabel, total: preview?.total ?? 0, cashier: me?.name, label } })
  }
  // A display that just connected asks for the current cart.
  displayRequest.current = push
  useEffect(push, [cart, bill, subtotal, discountAmount, me?.name]) // eslint-disable-line react-hooks/exhaustive-deps

  /** "Scan the QR" / "tap your card" on the display while the cashier takes payment. */
  const promptPayment = useCallback((method: PaymentMethod | null, amount: number) => {
    if (!code || !socketRef.current) return
    const payload = method === 'qr' ? { text: 'Scan the DuitNow QR to pay', kind: 'qr', amount, duration: 120000 } : method === 'card' ? { text: 'Please tap or insert your card', duration: 15000 } : { text: '' }
    socketRef.current.emit('display:message', { code, payload })
  }, [code, socketRef])

  const saleComplete = (invoice: { total: number; change: number }) => socketRef.current?.emit('sale:complete', { code, payload: { total: invoice.total, change: invoice.change } })

  return { promptPayment, saleComplete }
}
