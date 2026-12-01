'use client'

import {
  ArrowRightLeft, Combine, 
  Split, Trash2,
} from 'lucide-react'
import { Button, EmptyState, Modal } from '@/components/ui'
import { cx, minutesSince } from '@/lib/format'
import type { Bill } from '../pos.types'

export function BillsModal({ bills, current, money, onClose, onOpen, onAction }: { bills: Bill[]; current: Bill | null; money: (n: number) => string; onClose: () => void; onOpen: (b: Bill) => void; onAction: (a: 'merge' | 'move' | 'split' | 'cancel') => void }) {
  return (
    <Modal open onClose={onClose} size="lg" title="Open bills" subtitle={current ? `Selected: ${current.label}` : undefined}>
      {current && <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Button variant="secondary" icon={<Combine className="size-4" />} onClick={() => onAction('merge')}>Merge</Button>
        <Button variant="secondary" icon={<ArrowRightLeft className="size-4" />} onClick={() => onAction('move')} disabled={current.type !== 'dine_in'}>Move table</Button>
        <Button variant="secondary" icon={<Split className="size-4" />} onClick={() => onAction('split')}>Split</Button>
        <Button variant="secondary" className="!text-danger" icon={<Trash2 className="size-4" />} onClick={() => onAction('cancel')}>Cancel</Button>
      </div>}
      <div className="grid gap-2 sm:grid-cols-2">
        {bills.map((b) => (
          <button key={b.id} onClick={() => onOpen(b)} className={cx('rounded-2xl border-2 p-4 text-left transition', current?.id === b.id ? 'border-primary bg-primary-soft' : 'border-line hover:bg-surface-2')}>
            <div className="flex items-center justify-between"><span className="font-display text-lg font-extrabold">{b.label}</span><span className="font-bold tabular">{money(b.subtotal)}</span></div>
            <div className="mt-1 text-xs text-muted">{b.itemCount} items · {b.orders.length} orders · {minutesSince(b.openedAt)} min{b.orders.some((o) => o.status === 'pending') ? ' · waiting order' : ''}</div>
          </button>
        ))}
        {!bills.length && <EmptyState title="No open bills" />}
      </div>
    </Modal>
  )
}

export function PickBillModal({ title, bills, money, onClose, onPick }: { title: string; bills: Bill[]; money: (n: number) => string; onClose: () => void; onPick: (b: Bill) => void }) {
  return (
    <Modal open onClose={onClose} title={title}>
      <div className="grid gap-2">{bills.map((b) => <button key={b.id} onClick={() => onPick(b)} className="flex justify-between rounded-2xl border border-line p-4 text-left hover:bg-surface-2"><span className="font-bold">{b.label}</span><span className="tabular">{money(b.subtotal)}</span></button>)}{!bills.length && <EmptyState title="No other open bills" />}</div>
    </Modal>
  )
}
