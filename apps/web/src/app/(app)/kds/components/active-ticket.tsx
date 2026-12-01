'use client'

import { BellRing, Play, Timer } from 'lucide-react'
import { CHANNEL_LABELS, kdsColor, kdsStation, textOn, type KdsSettings } from '@rp/shared/features'
import { cx, time } from '@/lib/format'
import type { GRID } from '../kds.constants'
import type { Item, Ticket } from '../kds.types'
import { ageText, ageTone, clock, receivedAt, since, typeLabel } from '../kds.utils'
import { PaidBadge } from './paid-badge'
import { TicketItem } from './ticket-item'

type Props = {
  ticket: Ticket
  kds: KdsSettings
  now: number
  list: boolean
  grid: (typeof GRID)[keyof typeof GRID]
  showStation: boolean
  picked: string | null
  onTapItem: (item: Item) => void
  onStart: (ticket: Ticket) => void
  onReady: (ticket: Ticket) => void
}

/** A ticket still in the kitchen: colour band, number, timer, dishes, note, Start and Ready buttons. Turns amber / red as it waits. */
export function ActiveTicket({ ticket: t, kds, now, list, grid, showStation, picked, onTapItem, onStart, onReady }: Props) {
  const elapsed = since(receivedAt(t), now)
  const mins = elapsed / 60
  const color = kdsColor(kds, t)
  const byStation = kds.colorBy === 'station'
  const stationsHere = [...new Set(t.items.map((i) => i.station))].map((k) => kdsStation(kds, k))
  const waiting = t.items.filter((i) => !i.kdsDone && !i.kdsStartedAt).length
  return (
    <div className={cx('flex overflow-hidden rounded-3xl border-2', list ? 'flex-row flex-wrap' : 'flex-col', ageTone(mins))} style={{ zoom: grid.zoom }}>
      {color && (
        <div className={cx('flex items-center justify-between px-4 py-1.5 text-sm font-extrabold uppercase tracking-wide', list && 'basis-full')} style={{ background: color, color: textOn(color) }}>
          <span>{kds.colorBy === 'channel' ? CHANNEL_LABELS[t.channel] : typeLabel(t)}</span>
          <span className="opacity-80">{kds.colorBy === 'channel' ? typeLabel(t) : CHANNEL_LABELS[t.channel]}</span>
        </div>
      )}
      {byStation && <div className={cx('flex text-xs font-extrabold uppercase tracking-wide', list && 'basis-full')}>{stationsHere.map((s) => <span key={s.key} className="flex-1 truncate px-3 py-1.5 text-center" style={{ background: s.color, color: textOn(s.color) }}>{s.name}</span>)}</div>}
      <div className={cx('flex items-start justify-between p-4', list ? 'w-72 shrink-0 flex-col gap-2 border-r border-line/60' : 'border-b border-line/60')}>
        <div>
          <div className="flex flex-wrap items-center gap-2"><span className="font-display text-3xl font-extrabold">#{t.number}</span>{kds.showPayment && <PaidBadge paid={!!t.paid} />}</div>
          <div className="text-sm font-semibold text-muted">{t.tableName ? `Table ${t.tableName}` : typeLabel(t)}{color ? '' : ` · ${CHANNEL_LABELS[t.channel]}`}</div>
          {t.customerName && <div className="text-sm">{t.customerName}</div>}
        </div>
        <div className="text-right">
          <div className={cx('flex items-center justify-end gap-1 font-display text-2xl font-extrabold tabular', ageText(mins))}><Timer className="size-5" />{clock(elapsed)}</div>
          <div className="text-xs text-muted">received {time(receivedAt(t))}</div>
        </div>
      </div>
      <ul className={cx('flex-1 p-2', list && 'grid min-w-0 content-start gap-x-2 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]')}>
        {t.items.map((i) => <TicketItem key={i.id} item={i} kds={kds} received={receivedAt(t)} now={now} showStation={showStation} picked={picked} onTap={onTapItem} />)}
      </ul>
      {t.note && <div className={cx('mx-3 mb-2 rounded-xl bg-warning-soft px-3 py-2 text-sm font-bold text-warning', list && 'order-last basis-full')}>📝 {t.note}</div>}
      <div className={cx('m-3 flex gap-2', list && 'w-48 shrink-0 flex-col justify-center')}>
        {kds.itemFlow === 'start_done' && waiting > 0 && <button onClick={() => onStart(t)} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary text-base font-extrabold text-on-primary active:scale-[.98]"><Play className="size-5" />Start{waiting > 1 ? ' all' : ''}</button>}
        <button onClick={() => onReady(t)} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-success text-lg font-extrabold text-white active:scale-[.98]"><BellRing className="size-5" />Ready</button>
      </div>
    </div>
  )
}
