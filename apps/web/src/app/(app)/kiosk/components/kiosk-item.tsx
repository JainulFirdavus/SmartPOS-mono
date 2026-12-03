'use client'

import { useMemo, useState } from 'react'
import { ChefHat, Minus, Plus, X } from 'lucide-react'
import { round2 } from '@rp/shared/money'
import { Button } from '@/components/ui'
import { cx } from '@/lib/format'
import type { ModGroup } from '../../pos/cart.types'
import { type KioskLayout } from '@rp/shared/features'
import type { KioskDish, Line } from '../kiosk.types'
import { NoteChips } from './note-editor'
import { DishBadges } from './dish-badges'

export function KioskChoice({ icon, label, onClick, className = '' }: { icon: React.ReactNode; label: string; onClick: () => void; className?: string }) {
  return <button onClick={onClick} className={`flex h-44 flex-col items-center justify-center gap-4 rounded-[var(--k-r2)] bg-white text-primary-deep shadow-2xl transition active:scale-95 ${className}`}>{icon}<span className="font-display text-3xl font-extrabold">{label}</span></button>
}

export function KioskItem({ item, groups, quickNotes, money, variant, showImage, onClose, onAdd }: { item: KioskDish; groups: ModGroup[]; quickNotes: string[]; money: (n: number) => string; variant: KioskLayout['popup']; showImage: boolean; onClose: () => void; onAdd: (l: Omit<Line, 'key'>) => void }) {
  const [picked, setPicked] = useState<Record<string, string[]>>({})
  const [note, setNote] = useState('')
  const [qty, setQty] = useState(1)
  const base = item.discountPercent ? round2((item.price * (100 - item.discountPercent)) / 100) : Number(item.price)
  const mods = useMemo(() => groups.flatMap((g) => g.modifiers.filter((m) => picked[g.id]?.includes(m.id))), [groups, picked])
  const unit = round2(base + mods.reduce((s, m) => s + m.priceDelta, 0))
  const missing = groups.find((g) => (picked[g.id]?.length ?? 0) < g.minSelect)
  const toggle = (g: ModGroup, id: string) => setPicked((p) => {
    const cur = p[g.id] ?? []
    if (g.maxSelect === 1) return { ...p, [g.id]: cur[0] === id && g.minSelect === 0 ? [] : [id] }
    if (cur.includes(id)) return { ...p, [g.id]: cur.filter((x) => x !== id) }
    return cur.length >= g.maxSelect ? p : { ...p, [g.id]: [...cur, id] }
  })
  return (
    <div className={cx('rp-scrim fixed inset-0 z-40 flex justify-center bg-black/50', variant === 'center' ? 'items-end sm:items-center sm:p-6' : 'items-end')} onClick={onClose}>
      <div className={cx('rp-popup animate-pop flex w-full flex-col overflow-hidden bg-surface',
        variant === 'full' ? 'h-full max-h-full' : variant === 'sheet' ? 'max-h-[88dvh] rounded-t-[var(--k-r2)]' : 'max-h-[92dvh] max-w-3xl rounded-t-[var(--k-r2)] sm:rounded-[var(--k-r2)]')} onClick={(e) => e.stopPropagation()}>
        <div className="relative shrink-0">
          {showImage ? (item.imageUrl ? <img src={item.imageUrl} alt="" className={cx('w-full object-cover', variant === 'full' ? 'h-[38dvh]' : 'h-64')} /> : <div className="grid h-48 place-items-center bg-surface-2 text-8xl">{item.emoji}</div>) : <div className="h-20" />}
          <button onClick={onClose} className="absolute right-5 top-5 grid size-14 place-items-center rounded-full bg-white/95 text-stone-800 shadow-lg" aria-label="Close"><X className="size-7" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-7">
          <h2 className="font-display text-4xl font-extrabold">{item.name}</h2>
          <div className="mt-2 flex flex-wrap gap-2"><DishBadges item={item} inline /></div>
          {item.description && <p className="mt-2 text-lg text-muted">{item.description}</p>}
          {groups.map((g) => (
            <div key={g.id} className="mt-7">
              <div className="mb-3 flex items-baseline justify-between"><span className="text-2xl font-bold">{g.name}</span><span className="text-muted">{g.minSelect ? 'Required' : 'Optional'}</span></div>
              <div className="grid grid-cols-2 gap-3">
                {g.modifiers.filter((m) => m.isAvailable).map((m) => <button key={m.id} onClick={() => toggle(g, m.id)} className={cx('min-h-20 rounded-3xl border-[3px] px-5 text-left text-lg font-bold transition', picked[g.id]?.includes(m.id) ? 'border-primary bg-primary-soft' : 'border-line')}>{m.name}{m.priceDelta !== 0 && <span className="block text-base font-semibold text-muted">+{money(m.priceDelta)}</span>}</button>)}
              </div>
            </div>
          ))}
          <div className="mt-7">
            <div className="mb-3 flex items-baseline justify-between"><span className="flex items-center gap-2 text-2xl font-bold"><ChefHat className="size-6 text-primary" />Instructions for the chef</span><span className="text-muted">Optional</span></div>
            <NoteChips value={note} quickNotes={quickNotes} onChange={setNote} />
          </div>
        </div>
        <div className="flex items-center gap-4 border-t border-line p-6">
          <div className="flex items-center gap-2 rounded-3xl bg-surface-2 p-2"><button className="grid size-16 place-items-center rounded-2xl bg-surface" onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus className="size-7" /></button><span className="w-12 text-center text-3xl font-extrabold">{qty}</span><button className="grid size-16 place-items-center rounded-2xl bg-surface" onClick={() => setQty((q) => q + 1)}><Plus className="size-7" /></button></div>
          <Button size="xl" className="!h-20 flex-1 !text-2xl" disabled={!!missing} onClick={() => onAdd({ itemId: item.id, name: item.name, unit, qty, modifierIds: mods.map((m) => m.id), modifierNames: mods.map((m) => m.name), note: note.trim(), emoji: item.emoji, imageUrl: item.imageUrl })}>{missing ? `Choose ${missing.name}` : `Add · ${money(unit * qty)}`}</Button>
        </div>
      </div>
    </div>
  )
}
