'use client'

import { Minus, NotebookPen, Plus, Trash2 } from 'lucide-react'
import type { Line } from '../kiosk.types'

type Props = { line: Line; money: (n: number) => string; onQty: (line: Line, delta: number) => void; onEditNote: (line: Line) => void }

/** One cart line on the review screen: photo, options, instructions, price and − / + buttons. */
export function ReviewLine({ line: l, money, onQty, onEditNote }: Props) {
  return (
    <div className="flex items-center gap-4 rounded-[var(--k-r)] border border-line bg-surface p-4">
      {l.imageUrl ? <img src={l.imageUrl} alt="" className="size-20 rounded-2xl object-cover" /> : <span className="grid size-20 place-items-center rounded-2xl bg-surface-2 text-4xl">{l.emoji}</span>}
      <div className="min-w-0 flex-1">
        <div className="text-xl font-bold">{l.name}</div>
        {l.modifierNames.length > 0 && <div className="text-muted">{l.modifierNames.join(' · ')}</div>}
        {l.note && <div className="mt-1 font-semibold text-warning">📝 {l.note}</div>}
        <div className="mt-1 flex items-center gap-3">
          <span className="font-bold text-primary">{money(l.unit * l.qty)}</span>
          <button className="flex items-center gap-1 rounded-xl bg-surface-2 px-3 py-1.5 text-sm font-bold" onClick={() => onEditNote(l)}><NotebookPen className="size-4" />{l.note ? 'Edit instructions' : 'Add instructions'}</button>
        </div>
      </div>
      <div className="flex items-center gap-2 rounded-2xl bg-surface-2 p-1.5">
        <button className="grid size-14 place-items-center rounded-xl bg-surface" onClick={() => onQty(l, -1)}>{l.qty === 1 ? <Trash2 className="size-6 text-danger" /> : <Minus className="size-6" />}</button>
        <span className="w-10 text-center text-2xl font-extrabold">{l.qty}</span>
        <button className="grid size-14 place-items-center rounded-xl bg-surface" onClick={() => onQty(l, 1)}><Plus className="size-6" /></button>
      </div>
    </div>
  )
}
