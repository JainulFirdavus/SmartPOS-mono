'use client'

import { Check, ChefHat } from 'lucide-react'
import { cx } from '@/lib/format'
import { ORDER_NOTE_CHIPS } from '../kiosk.constants'
import { toggleChip } from '../kiosk.utils'
import type { OrderType } from '../use-kiosk'

type Props = { type: OrderType; value: string; onChange: (note: string | ((prev: string) => string)) => void }

/** "Anything else for the kitchen?": quick chips plus a free-text note for the whole order. */
export function OrderNote({ type, value, onChange }: Props) {
  return (
    <div className="mt-4 rounded-[var(--k-r)] border border-line bg-surface p-5">
      <div className="flex items-center gap-2 text-lg font-bold"><ChefHat className="size-6 text-primary" />Anything else for the kitchen?</div>
      <div className="mt-3 flex flex-wrap gap-2">
        {ORDER_NOTE_CHIPS[type].map((c) => {
          const on = value.split(', ').includes(c)
          return <button key={c} onClick={() => onChange((n) => toggleChip(n, c))} className={cx('min-h-12 rounded-2xl border-2 px-4 text-base font-bold transition', on ? 'border-primary bg-primary-soft text-primary-deep' : 'border-line')}>{on && <Check className="mr-1 inline size-4" />}{c}</button>
        })}
      </div>
      <input value={value} maxLength={300} onChange={(e) => onChange(e.target.value)} placeholder="Type a note for the whole order (optional)" className="mt-3 h-14 w-full rounded-2xl border-2 border-line bg-surface px-4 text-lg outline-none focus:border-primary" />
      <p className="mt-2 text-sm text-muted">Allergies? Please also tell our staff at the counter.</p>
    </div>
  )
}
