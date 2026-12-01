'use client'

import {
  Bell, ChefHat,
} from 'lucide-react'
import { CHANNEL_LABELS } from '@rp/shared/features'
import { Button, EmptyState, Modal } from '@/components/ui'
import { minutesSince } from '@/lib/format'
import type { Order } from '../pos.types'

export function IncomingModal({ orders, money, onClose, onAccept, onReject }: { orders: Order[]; money: (n: number) => string; onClose: () => void; onAccept: (o: Order) => void; onReject: (o: Order) => void }) {
  return (
    <Modal open onClose={onClose} size="lg" title="Incoming orders" subtitle="QR and kiosk orders waiting for you. Accepting sends them to the kitchen and adds them to the table’s bill.">
      {orders.length ? <div className="grid gap-3">
        {orders.map((o) => (
          <div key={o.id} className="rounded-3xl border-2 border-warning/40 bg-surface p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><div className="font-display text-2xl font-extrabold">#{o.number} <span className="text-base font-bold text-muted">{o.tableName ? `· Table ${o.tableName}` : `· ${o.type === 'takeaway' ? 'Takeaway' : 'Dine-in'}`}</span></div><div className="text-xs text-muted">{CHANNEL_LABELS[o.channel]} · {o.customerName ?? 'Guest'} · {minutesSince(o.createdAt)} min ago</div></div>
              <span className="font-display text-xl font-extrabold">{money(o.subtotal)}</span>
            </div>
            <ul className="my-3 grid gap-1 text-sm">{o.items.map((i) => <li key={i.id}><b>{i.qty}×</b> {i.name}{(i.modifiers.length > 0 || i.note) && <span className="text-muted"> — {[...i.modifiers.map((m) => m.name), i.note].filter(Boolean).join(', ')}</span>}</li>)}</ul>
            {o.note && <div className="mb-3 rounded-xl bg-warning-soft px-3 py-2 text-sm text-warning">📝 {o.note}</div>}
            <div className="grid grid-cols-2 gap-2"><Button variant="secondary" size="lg" onClick={() => onReject(o)}>Reject</Button><Button variant="success" size="lg" icon={<ChefHat className="size-5" />} onClick={() => onAccept(o)}>Accept</Button></div>
          </div>
        ))}
      </div> : <EmptyState icon={<Bell className="size-6" />} title="No waiting orders">New QR and kiosk orders ring here.</EmptyState>}
    </Modal>
  )
}
