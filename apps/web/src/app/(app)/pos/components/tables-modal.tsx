'use client'

import { useState } from 'react'
import { Users } from 'lucide-react'
import { Badge, Modal, Segmented } from '@/components/ui'
import { cx, minutesSince } from '@/lib/format'

/* ---------------- Tables ---------------- */

export type TableRow = { id: string; name: string; area: string; seats: number; billId: string | null; billTotal: number; guests: number | null; openedAt: string | null; pendingOrders: number; readyOrders: number; isActive: boolean }

export function TablesModal({ tables, money, currentBillId, onClose, onPick }: { tables: TableRow[]; money: (n: number) => string; currentBillId: string | null; onClose: () => void; onPick: (t: TableRow) => void }) {
  const areas = [...new Set(tables.map((t) => t.area))]
  const [area, setArea] = useState(areas[0] ?? '')
  const list = tables.filter((t) => t.isActive && (!area || t.area === area))
  return (
    <Modal open onClose={onClose} size="full" title="Tables" subtitle="Tap a free table to start an order, or an occupied one to open its bill.">
      {areas.length > 1 && <div className="mb-4"><Segmented value={area} onChange={setArea} options={areas.map((a) => ({ value: a, label: a }))} /></div>}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {list.map((t) => (
          <button key={t.id} onClick={() => onPick(t)} className={cx('relative flex aspect-square flex-col justify-between rounded-3xl border-2 p-4 text-left transition active:scale-95', t.billId ? 'border-primary/50 bg-primary-soft' : 'border-line bg-surface hover:bg-surface-2', currentBillId && t.billId === currentBillId && 'ring-4 ring-primary')}>
            <div className="flex items-start justify-between"><span className="font-display text-2xl font-extrabold">{t.name}</span>{t.pendingOrders > 0 && <Badge tone="warning">{t.pendingOrders} new</Badge>}{t.readyOrders > 0 && !t.pendingOrders && <Badge tone="success">ready</Badge>}</div>
            {t.billId ? <div><div className="font-bold tabular">{money(t.billTotal)}</div><div className="flex items-center gap-1 text-xs text-muted"><Users className="size-3" />{t.guests} · {t.openedAt ? `${minutesSince(t.openedAt)} min` : ''}</div></div> : <div className="text-xs font-semibold text-muted">Free · {t.seats} seats</div>}
          </button>
        ))}
      </div>
    </Modal>
  )
}
