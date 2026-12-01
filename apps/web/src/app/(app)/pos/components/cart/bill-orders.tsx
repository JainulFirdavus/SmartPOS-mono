'use client'

import { Minus } from 'lucide-react'
import { CHANNEL_LABELS } from '@rp/shared/features'
import { Badge } from '@/components/ui'
import { cx } from '@/lib/format'
import type { Bill, OrderItem } from '../../pos.types'

type Props = { bill: Bill; money: (n: number) => string; onVoid: (item: OrderItem, qty: number) => void }

/** Rounds already sent to the kitchen on this bill. Staff can remove one of a dish (not on waiting orders). */
export function BillOrders({ bill, money, onVoid }: Props) {
  return (
    <>
      {bill.orders.filter((o) => !['rejected', 'cancelled'].includes(o.status)).map((o) => (
        <div key={o.id} className="mb-2 rounded-2xl bg-surface-2/60 p-2.5">
          <div className="mb-1 flex items-center justify-between px-1 text-xs">
            <span className="font-bold">#{o.number} · {CHANNEL_LABELS[o.channel]}</span>
            <Badge tone={o.status === 'pending' ? 'warning' : o.status === 'ready' ? 'success' : 'neutral'} className="!py-0.5">{o.status}</Badge>
          </div>
          {o.items.filter((i) => i.qty > 0).map((i) => (
            <div key={i.id} className="group flex items-center gap-2 rounded-xl px-1 py-1 text-sm">
              <span className="w-6 text-center font-bold">{i.qty}</span>
              <span className="min-w-0 flex-1">
                <span className={cx('block truncate', i.kdsDone && 'text-muted')}>{i.name}</span>
                {(i.modifiers.length > 0 || i.note) && <span className="block truncate text-xs text-muted">{[...i.modifiers.map((m) => m.name), i.note].filter(Boolean).join(' · ')}</span>}
              </span>
              <span className="tabular text-muted">{money(i.total)}</span>
              {o.status !== 'pending' && <button className="grid size-7 place-items-center rounded-lg text-muted opacity-60 hover:bg-danger-soft hover:text-danger group-hover:opacity-100" title="Remove one" onClick={() => onVoid(i, i.qty - 1)}><Minus className="size-3.5" /></button>}
            </div>
          ))}
        </div>
      ))}
    </>
  )
}
