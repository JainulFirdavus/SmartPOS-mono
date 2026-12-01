'use client'

import { RotateCcw, Timer } from 'lucide-react'
import { kdsColor, kdsStation, type KdsSettings } from '@rp/shared/features'
import { cx } from '@/lib/format'
import type { GRID } from '../kds.constants'
import type { Ticket } from '../kds.types'
import { clock, receivedAt, since, typeLabel } from '../kds.utils'
import { PaidBadge } from './paid-badge'

type Props = { ticket: Ticket; kds: KdsSettings; list: boolean; grid: (typeof GRID)[keyof typeof GRID]; onRecall: (ticket: Ticket) => void }

/** A finished ticket (shown for 20 minutes): how long it took, and Recall to send it back to the kitchen. */
export function ReadyTicket({ ticket: t, kds, list, grid, onRecall }: Props) {
  const c = kdsColor(kds, t) ?? (kds.colorBy === 'station' ? kdsStation(kds, t.items[0]?.station).color : null)
  return (
    <div className={cx('flex rounded-3xl border-2 border-success/50 bg-success-soft p-4 opacity-80', list ? 'flex-row flex-wrap items-center gap-x-6 gap-y-2' : 'flex-col')} style={{ zoom: grid.zoom, ...(c ? { borderLeftWidth: 10, borderLeftColor: c } : {}) }}>
      <div className="flex items-center justify-between gap-2"><span className="font-display text-3xl font-extrabold">#{t.number}</span><span className="flex flex-wrap gap-1.5">{kds.showPayment && <PaidBadge paid={!!t.paid} />}<span className="rounded-full bg-success px-3 py-1 text-sm font-bold text-white">READY</span></span></div>
      <div className="mt-1 text-sm text-muted">{t.tableName ? `Table ${t.tableName}` : typeLabel(t)} · {t.items.reduce((s, i) => s + i.qty, 0)} items</div>
      <div className="mt-1 flex items-center gap-1 text-sm font-bold"><Timer className="size-4" />Ready in {clock(since(receivedAt(t), t.readyAt))}</div>
      <button onClick={() => onRecall(t)} className="mt-3 flex h-11 items-center justify-center gap-2 rounded-xl bg-surface-2 text-sm font-bold"><RotateCcw className="size-4" />Recall</button>
    </div>
  )
}
