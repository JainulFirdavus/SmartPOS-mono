'use client'

import { kdsStation, type KdsSettings } from '@rp/shared/features'
import { cx } from '@/lib/format'
import { dishKey } from '../all-day'
import type { Item } from '../kds.types'
import { ItemTimer } from './item-timer'

type Props = {
  item: Item
  kds: KdsSettings
  received: string
  now: number
  /** Show the dish's station under its name (only when viewing every station). */
  showStation: boolean
  /** Dish highlighted from the "All day" panel. */
  picked: string | null
  onTap: (item: Item) => void
}

/** One dish on a ticket. Tapping it starts / finishes it; done dishes are struck through. */
export function TicketItem({ item: i, kds, received, now, showStation, picked, onTap }: Props) {
  const byStation = kds.colorBy === 'station'
  const st = kdsStation(kds, i.station)
  const cooking = !i.kdsDone && !!i.kdsStartedAt
  return (
    <li>
      <button onClick={() => onTap(i)} title={i.kdsDone ? `Done by ${i.kdsDoneBy ?? '—'}` : cooking ? `Started by ${i.kdsStartedBy ?? '—'}` : undefined}
        className={cx('flex w-full items-start gap-3 rounded-2xl py-2.5 pr-3 text-left transition hover:bg-surface-2/60', byStation ? 'border-l-[6px] pl-2.5' : 'pl-3', cooking && 'bg-primary-soft/60', picked && !i.kdsDone && dishKey(i) === picked && 'ring-4 ring-primary ring-inset')}
        style={byStation ? { borderLeftColor: st.color } : undefined}>
        <span className={cx('font-display text-2xl font-extrabold', i.kdsDone && 'opacity-40')}>{i.qty}</span>
        <span className={cx('min-w-0 flex-1', i.kdsDone && 'opacity-40')}>
          <span className={cx('block text-lg font-bold leading-tight', i.kdsDone && 'line-through')}>{i.name}</span>
          {i.modifiers.map((m) => <span key={m.name} className="block text-sm text-primary">+ {m.name}</span>)}
          {i.note && <span className="block text-sm font-bold text-warning">! {i.note}</span>}
          {showStation && !byStation && <span className="mt-1 inline-flex items-center gap-1 text-xs font-bold" style={{ color: st.color }}><span className="size-2 rounded-full" style={{ background: st.color }} />{st.name}</span>}
        </span>
        <ItemTimer item={i} received={received} now={now} flow={kds.itemFlow} />
      </button>
    </li>
  )
}
