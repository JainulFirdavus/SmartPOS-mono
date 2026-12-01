'use client'

import { ChevronUp, MoreVertical, ShoppingBag, Truck, UtensilsCrossed, X } from 'lucide-react'
import { EmptyState, IconButton } from '@/components/ui'
import { minutesSince } from '@/lib/format'
import type { RegisterOrder } from '../../hooks/use-register-order'
import { BillOrders } from './bill-orders'
import { CartLineRow } from './cart-line-row'
import { CartTotals } from './cart-totals'

/** The order panel: which table / bill, what was sent, what is new, totals, and the Kitchen / Pay buttons. */
export function CartPanel({ o, isWaiter }: { o: RegisterOrder; isWaiter: boolean }) {
  const { bill, cart, orderType, money } = o
  const TypeIcon = orderType === 'dine_in' ? UtensilsCrossed : orderType === 'delivery' ? Truck : ShoppingBag
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <button onClick={() => o.setModal('tables')} className="flex min-w-0 items-center gap-2 text-left">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><TypeIcon className="size-5" /></span>
          <span className="min-w-0">
            <span className="block truncate font-display text-lg font-extrabold">{o.contextLabel}</span>
            <span className="text-xs text-muted">{bill ? `${bill.guests} guests · open ${minutesSince(bill.openedAt)} min` : orderType === 'dine_in' ? 'Tap to choose a table' : 'New order'}</span>
          </span>
        </button>
        <div className="flex gap-1">
          {bill && <IconButton label="Bill actions" onClick={() => o.setModal('bills')}><MoreVertical className="size-5" /></IconButton>}
          {(cart.length > 0 || bill) && <IconButton label="Clear" onClick={o.reset}><X className="size-5" /></IconButton>}
          <IconButton label="Close" className="lg:hidden" onClick={() => o.setCartOpen(false)}><ChevronUp className="size-5 rotate-180" /></IconButton>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2 scroll-thin">
        {bill && <BillOrders bill={bill} money={money} onVoid={(i, qty) => void o.voidLine(i, qty)} />}
        {cart.length > 0 && bill && <div className="mb-1 mt-3 px-1 text-xs font-bold uppercase tracking-wide text-primary">New round · not sent</div>}
        {cart.map((l) => <CartLineRow key={l.key} line={l} money={money} onQty={o.setQty} />)}
        {!cart.length && !bill?.orders.length && <EmptyState icon={<ShoppingBag className="size-6" />} title="Cart is empty">Tap dishes to add them.</EmptyState>}
      </div>
      <CartTotals settings={o.settings!} itemCount={o.itemCount} subtotal={o.subtotal} discount={o.discountAmount} preview={o.preview} money={money}
        canSend={!!cart.length && !o.busy} canPay={(!!cart.length || !!bill) && !o.busy && !isWaiter}
        onDiscount={() => o.setModal('discount')} onSend={() => void o.send()} onPay={() => void o.openPay()} />
    </div>
  )
}
