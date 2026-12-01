'use client'

import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui'
import { OrderNote } from '../components/order-note'
import { ReviewLine } from '../components/review-line'
import type { KioskState } from '../use-kiosk'

/** Review screen: cart lines, kitchen note, the guest's name, the total and "Place order". */
export function ReviewScreen({ k }: { k: KioskState }) {
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-20 shrink-0 items-center gap-4 border-b border-line bg-surface px-6">
        <button className="grid size-12 place-items-center rounded-2xl bg-surface-2" onClick={() => k.setStep('menu')} aria-label="Back"><ArrowLeft className="size-6" /></button>
        <div className="font-display text-2xl font-extrabold">Your order</div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        <div className="mx-auto grid max-w-3xl gap-3">
          {k.lines.map((l) => <ReviewLine key={l.key} line={l} money={k.money} onQty={k.changeQty} onEditNote={k.setEditNote} />)}
          <OrderNote type={k.type} value={k.orderNote} onChange={k.setOrderNote} />
          <label className="mt-4 grid gap-2">
            <span className="text-lg font-bold">Your name (so we can call you)</span>
            <input value={k.name} maxLength={30} onChange={(e) => k.setName(e.target.value)} className="h-16 rounded-2xl border-2 border-line bg-surface px-5 text-2xl outline-none focus:border-primary" />
          </label>
          {k.error && <div className="rounded-2xl bg-danger-soft p-4 text-lg font-bold text-danger">{k.error}</div>}
        </div>
      </div>
      <div className="border-t border-line bg-surface p-5">
        <div className="mx-auto flex max-w-3xl items-center gap-4">
          <div><div className="text-muted">Total (tax added at the counter)</div><div className="font-display text-4xl font-extrabold">{k.money(k.total)}</div></div>
          <Button size="xl" className="ml-auto !h-20 !px-10 !text-2xl" loading={k.busy} disabled={!k.lines.length} onClick={() => void k.place()}>Place order</Button>
        </div>
      </div>
    </div>
  )
}
