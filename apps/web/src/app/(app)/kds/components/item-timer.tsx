'use client'

import { Check, Flame } from 'lucide-react'
import { type KdsSettings } from '@rp/shared/features'
import type { Item } from '../kds.types'
import { clock, since } from '../kds.utils'

/** Per-item clock: waiting since received → cooking since started → frozen "done in" time. */
export function ItemTimer({ item, received, now, flow }: { item: Item; received: string; now: number; flow: KdsSettings['itemFlow'] }) {
  if (item.kdsDone) {
    return <span className="flex shrink-0 flex-col items-end text-success"><Check className="size-6" /><span className="text-xs font-bold tabular">{clock(since(item.kdsStartedAt ?? received, item.kdsDoneAt ?? now))}</span></span>
  }
  if (item.kdsStartedAt) {
    return <span className="flex shrink-0 flex-col items-end text-primary"><span className="flex items-center gap-1 text-sm font-extrabold tabular"><Flame className="size-4 animate-pulse" />{clock(since(item.kdsStartedAt, now))}</span><span className="text-[11px] font-bold uppercase">cooking</span></span>
  }
  return <span className="flex shrink-0 flex-col items-end text-muted"><span className="text-sm font-bold tabular">{clock(since(received, now))}</span><span className="text-[11px] font-bold uppercase">{flow === 'done_only' ? 'tap when done' : 'tap to start'}</span></span>
}
