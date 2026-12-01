'use client'

import { Percent, Send } from 'lucide-react'
import type { priceBill } from '@rp/shared/money'
import { Button } from '@/components/ui'
import type { Settings } from '../../cart.types'

type Props = {
  settings: Settings
  itemCount: number
  subtotal: number
  discount: number
  preview: ReturnType<typeof priceBill> | null
  money: (n: number) => string
  canSend: boolean
  canPay: boolean
  onDiscount: () => void
  onSend: () => void
  onPay: () => void
}

/** Subtotal, discount, service, tax and total, with Discount, Kitchen and Pay buttons. */
export function CartTotals({ settings, itemCount, subtotal, discount, preview, money, canSend, canPay, onDiscount, onSend, onPay }: Props) {
  return (
    <div className="border-t border-line p-3">
      <div className="mb-3 grid gap-1 px-1 text-sm">
        <div className="flex justify-between text-muted"><span>Subtotal · {itemCount} items</span><span className="tabular">{money(subtotal)}</span></div>
        {discount > 0 && <div className="flex justify-between text-success"><span>Discount</span><span className="tabular">-{money(discount)}</span></div>}
        {preview && preview.serviceCharge > 0 && <div className="flex justify-between text-muted"><span>Service</span><span className="tabular">{money(preview.serviceCharge)}</span></div>}
        {preview && preview.tax > 0 && <div className="flex justify-between text-muted"><span>{settings.taxLabel} {settings.taxRate}%</span><span className="tabular">{money(preview.tax)}</span></div>}
        <div className="flex items-end justify-between pt-1"><span className="font-bold">Total</span><span className="font-display text-3xl font-extrabold tabular">{money(preview?.total ?? 0)}</span></div>
      </div>
      <div className="grid grid-cols-[auto_1fr_1.3fr] gap-2">
        <Button variant="secondary" size="lg" className="!px-3" onClick={onDiscount} disabled={!subtotal} aria-label="Discount"><Percent className="size-5" /></Button>
        <Button variant="secondary" size="lg" icon={<Send className="size-5" />} disabled={!canSend} onClick={onSend}>Kitchen</Button>
        <Button size="lg" variant="success" disabled={!canPay} onClick={onPay}>Pay {preview ? money(preview.total) : ''}</Button>
      </div>
    </div>
  )
}
