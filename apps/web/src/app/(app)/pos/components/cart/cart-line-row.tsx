'use client'

import { Minus, Plus, Trash2 } from 'lucide-react'
import type { CartLine } from '../../cart.types'

/** A dish not sent yet, with − / + (− on the last one removes it). */
export function CartLineRow({ line: l, money, onQty }: { line: CartLine; money: (n: number) => string; onQty: (key: string, qty: number) => void }) {
  return (
    <div className="animate-pop flex items-center gap-2 rounded-2xl px-2 py-2">
      <span className="text-xl">{l.emoji ?? '🍽️'}</span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{l.name}</div>
        {(l.modifierNames.length > 0 || l.note) && <div className="truncate text-xs text-muted">{[...l.modifierNames, l.note].filter(Boolean).join(' · ')}</div>}
        <div className="text-xs text-muted">{money(l.unit)}</div>
      </div>
      <div className="flex items-center gap-1 rounded-xl bg-surface-2 p-0.5">
        <button className="grid size-8 place-items-center rounded-lg hover:bg-line" onClick={() => onQty(l.key, l.qty - 1)}>{l.qty === 1 ? <Trash2 className="size-3.5 text-danger" /> : <Minus className="size-4" />}</button>
        <span className="w-6 text-center text-sm font-bold">{l.qty}</span>
        <button className="grid size-8 place-items-center rounded-lg hover:bg-line" onClick={() => onQty(l.key, l.qty + 1)}><Plus className="size-4" /></button>
      </div>
      <span className="w-16 text-right text-sm font-bold tabular">{money(l.unit * l.qty)}</span>
    </div>
  )
}
