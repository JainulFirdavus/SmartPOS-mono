'use client'

import { Bell, X } from 'lucide-react'
import { time } from '@/lib/format'
import type { TableCall } from '../pos.types'

/** Waiter calls and bill requests from guests' phones; tap one to clear it. */
export function TableCalls({ calls, onDismiss }: { calls: TableCall[]; onDismiss: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2 border-b border-line bg-warning-soft px-3 py-2">
      {calls.map((c) => (
        <button key={c.id} onClick={() => onDismiss(c.id)} className="flex items-center gap-2 rounded-xl bg-surface px-3 py-1.5 text-sm font-bold text-warning">
          <Bell className="size-4" />{c.tableName}: {c.reason === 'bill' ? 'wants the bill' : 'calls a waiter'} · {time(c.at)}<X className="size-3.5" />
        </button>
      ))}
    </div>
  )
}
