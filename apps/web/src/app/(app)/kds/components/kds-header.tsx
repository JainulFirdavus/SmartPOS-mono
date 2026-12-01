'use client'

import { ChefHat, Expand, Layers, Volume2, VolumeX } from 'lucide-react'
import { CHANNEL_LABELS, ORDER_TYPE_LABELS, textOn, type Channel, type KdsSettings, type OrderType } from '@rp/shared/features'
import { cx } from '@/lib/format'

type Props = {
  kds: KdsSettings
  station: string
  onPickStation: (key: string) => void
  cooking: number
  ready: number
  totals: boolean
  onToggleTotals: () => void
  sound: boolean
  onToggleSound: () => void
}

/** Kitchen top bar: station tabs, colour legend, counts, "All day", sound and full screen. */
export function KdsHeader({ kds, station, onPickStation, cooking, ready, totals, onToggleTotals, sound, onToggleSound }: Props) {
  const legend: [string, string][] =
    kds.colorBy === 'type' ? (Object.keys(ORDER_TYPE_LABELS) as OrderType[]).map((k) => [ORDER_TYPE_LABELS[k], kds.types[k]])
    : kds.colorBy === 'channel' ? (Object.keys(CHANNEL_LABELS) as Channel[]).map((k) => [CHANNEL_LABELS[k], kds.channels[k]])
    : []
  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-4">
      <ChefHat className="size-6 text-primary" /><span className="font-display text-xl font-extrabold">Kitchen</span>
      <div className="ml-4 flex min-w-0 gap-1 overflow-x-auto rounded-xl bg-surface-2 p-1">
        <button onClick={() => onPickStation('all')} className={cx('h-9 shrink-0 rounded-lg px-4 text-sm font-bold', station === 'all' ? 'bg-primary text-on-primary' : 'text-muted')}>All</button>
        {kds.stations.map((s) => (
          <button key={s.key} onClick={() => onPickStation(s.key)} className={cx('flex h-9 shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-bold', station === s.key ? '' : 'text-muted')} style={station === s.key ? { background: s.color, color: textOn(s.color) } : undefined}>
            {station !== s.key && <span className="size-2.5 rounded-full" style={{ background: s.color }} />}{s.name}
          </button>
        ))}
      </div>
      <div className="ml-auto flex items-center gap-4 text-sm">
        {legend.length > 0 && <div className="hidden items-center gap-1.5 2xl:flex">{legend.map(([label, c]) => <span key={label} className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: c, color: textOn(c) }}>{label}</span>)}</div>}
        <span className="whitespace-nowrap"><b className="text-xl">{cooking}</b> cooking</span><span className="whitespace-nowrap"><b className="text-xl text-success">{ready}</b> ready</span>
        <button onClick={onToggleTotals} aria-pressed={totals} title="All day totals" className={cx('flex h-10 items-center gap-1.5 rounded-xl px-3 font-bold', totals ? 'bg-primary text-on-primary' : 'bg-surface-2')}><Layers className="size-5" /><span className="hidden md:inline">All day</span></button>
        <button onClick={onToggleSound} aria-label={sound ? 'Mute' : 'Sound on'} className="grid size-10 place-items-center rounded-xl bg-surface-2">{sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}</button>
        <button onClick={() => void document.documentElement.requestFullscreen?.()} aria-label="Full screen" className="grid size-10 place-items-center rounded-xl bg-surface-2"><Expand className="size-5" /></button>
      </div>
    </header>
  )
}
