'use client'

import { useState } from 'react'
import {
  Minus, Plus,
} from 'lucide-react'
import { Button, Modal } from '@/components/ui'
import type { Bill } from '../pos.types'

export function SplitModal({ bill, money, onClose, onSplit }: { bill: Bill; money: (n: number) => string; onClose: () => void; onSplit: (items: { orderItemId: string; qty: number }[]) => void }) {
  const lines = bill.orders.filter((o) => !['pending', 'rejected', 'cancelled'].includes(o.status)).flatMap((o) => o.items.filter((i) => i.qty > 0))
  const [pick, setPick] = useState<Record<string, number>>({})
  const total = lines.reduce((s, i) => s + (pick[i.id] ?? 0) * Number(i.unitPrice), 0)
  return (
    <Modal open onClose={onClose} size="lg" title={`Split ${bill.label}`} subtitle="Choose what moves to a new bill. Each bill is then paid on its own." footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!Object.values(pick).some(Boolean)} onClick={() => onSplit(Object.entries(pick).filter(([, q]) => q > 0).map(([orderItemId, qty]) => ({ orderItemId, qty })))}>Split {money(total)}</Button></>}>
      <div className="grid gap-2">
        {lines.map((i) => (
          <div key={i.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2">
            <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{i.name}</span><span className="text-xs text-muted">{i.qty} × {money(Number(i.unitPrice))}</span></span>
            <div className="flex items-center gap-1 rounded-xl bg-surface-2 p-0.5">
              <button className="grid size-9 place-items-center rounded-lg" onClick={() => setPick((p) => ({ ...p, [i.id]: Math.max(0, (p[i.id] ?? 0) - 1) }))}><Minus className="size-4" /></button>
              <span className="w-8 text-center font-bold">{pick[i.id] ?? 0}</span>
              <button className="grid size-9 place-items-center rounded-lg" onClick={() => setPick((p) => ({ ...p, [i.id]: Math.min(i.qty, (p[i.id] ?? 0) + 1) }))}><Plus className="size-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  )
}
