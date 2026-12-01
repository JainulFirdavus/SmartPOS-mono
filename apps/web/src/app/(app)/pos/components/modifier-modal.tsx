'use client'

import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { round2 } from '@rp/shared/money'
import { Button, Field, Input, Modal } from '@/components/ui'
import { cx } from '@/lib/format'
import type { CartLine, MenuItem, ModGroup } from '../cart.types'
import { salePrice } from '../cart.utils'

/* ---------------- Modifiers ---------------- */

export function ModifierModal({ item, groups, money, onClose, onAdd }: { item: MenuItem; groups: ModGroup[]; money: (n: number) => string; onClose: () => void; onAdd: (line: Omit<CartLine, 'key'>) => void }) {
  const [picked, setPicked] = useState<Record<string, string[]>>({})
  const [qty, setQty] = useState(1)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const extra = groups.flatMap((g) => g.modifiers.filter((m) => picked[g.id]?.includes(m.id))).reduce((s, m) => s + m.priceDelta, 0)
  const unit = round2(salePrice(item) + extra)
  const toggle = (g: ModGroup, id: string) => {
    setError(null)
    setPicked((p) => {
      const cur = p[g.id] ?? []
      if (g.maxSelect === 1) return { ...p, [g.id]: cur[0] === id && g.minSelect === 0 ? [] : [id] }
      if (cur.includes(id)) return { ...p, [g.id]: cur.filter((x) => x !== id) }
      if (cur.length >= g.maxSelect) return p
      return { ...p, [g.id]: [...cur, id] }
    })
  }
  const add = () => {
    const missing = groups.find((g) => (picked[g.id]?.length ?? 0) < g.minSelect)
    if (missing) return setError(`Choose ${missing.name}`)
    const mods = groups.flatMap((g) => g.modifiers.filter((m) => picked[g.id]?.includes(m.id)))
    onAdd({ itemId: item.id, name: item.name, unit, qty, modifierIds: mods.map((m) => m.id), modifierNames: mods.map((m) => m.name), note: note.trim(), emoji: item.emoji })
  }
  return (
    <Modal open onClose={onClose} size="lg" title={<span className="flex items-center gap-2"><span className="text-2xl">{item.emoji}</span>{item.name}</span>} footer={<>
      <div className="mr-auto flex items-center gap-2 rounded-2xl bg-surface-2 p-1"><button className="grid size-11 place-items-center rounded-xl bg-surface" onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus className="size-5" /></button><span className="w-8 text-center text-lg font-bold">{qty}</span><button className="grid size-11 place-items-center rounded-xl bg-surface" onClick={() => setQty((q) => q + 1)}><Plus className="size-5" /></button></div>
      <Button size="lg" onClick={add}>Add · {money(unit * qty)}</Button>
    </>}>
      <div className="grid gap-5">
        {groups.map((g) => (
          <div key={g.id}>
            <div className="mb-2 flex items-baseline justify-between"><span className="font-bold">{g.name}</span><span className="text-xs text-muted">{g.minSelect ? 'Required' : 'Optional'}{g.maxSelect > 1 ? ` · up to ${g.maxSelect}` : ''}</span></div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {g.modifiers.filter((m) => m.isAvailable).map((m) => {
                const on = picked[g.id]?.includes(m.id)
                return <button key={m.id} onClick={() => toggle(g, m.id)} className={cx('min-h-14 rounded-2xl border-2 px-3 py-2 text-left text-sm font-semibold transition active:scale-[.98]', on ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:bg-surface-2')}>{m.name}{m.priceDelta !== 0 && <span className="block text-xs text-muted">+{money(m.priceDelta)}</span>}</button>
              })}
            </div>
          </div>
        ))}
        <Field label="Note for the kitchen"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Less oil, no onion…" /></Field>
        {error && <div className="rounded-xl bg-danger-soft px-4 py-2 text-sm font-semibold text-danger">{error}</div>}
      </div>
    </Modal>
  )
}
