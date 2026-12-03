'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { Button, IconButton, Input } from '@/components/ui'
import { money } from '@/lib/format'

export type CustomPreset = { name: string; price?: number | null }
const MAX = 30

/**
 * POS → Custom item quick picks. A name with a price adds in one tap on the POS;
 * a name without a price fills the name and waits for the cashier to type the price.
 */
export function CustomPresetsEditor({ value, onChange, currency }: { value: CustomPreset[] | undefined; onChange: (v: CustomPreset[]) => void; currency: string }) {
  const list = value ?? []
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const add = () => {
    const n = name.trim().slice(0, 40)
    if (!n || list.length >= MAX) return
    const p = Number(price)
    onChange([...list, { name: n, price: price.trim() && p > 0 ? Math.round(p * 100) / 100 : null }])
    setName('')
    setPrice('')
  }
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= list.length) return
    const next = [...list]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }
  const setPriceAt = (i: number, text: string) => {
    const p = Number(text)
    onChange(list.map((x, k) => (k === i ? { ...x, price: text.trim() && p > 0 ? p : null } : x)))
  }

  return (
    <div className="grid gap-3">
      {list.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {list.map((p, i) => (
            <li key={`${p.name}-${i}`} className="flex items-center gap-2 px-3 py-1.5">
              <span className="min-w-0 flex-1 truncate text-sm font-semibold" title={p.name}>{p.name}</span>
              {/* Input is always w-full, so a fixed-width box keeps room for the name. */}
              <div className="w-28 shrink-0">
                <Input aria-label={`Price for ${p.name}`} className="!h-9 text-right" type="number" inputMode="decimal" step="0.01" min="0"
                  placeholder="Any price" defaultValue={p.price ?? ''} onBlur={(e) => setPriceAt(i, e.target.value)} />
              </div>
              <IconButton label="Move up" className="size-8" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></IconButton>
              <IconButton label="Move down" className="size-8" disabled={i === list.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></IconButton>
              <IconButton label={`Remove ${p.name}`} className="size-8 hover:!text-danger" onClick={() => onChange(list.filter((_, k) => k !== i))}><X className="size-4" /></IconButton>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">No quick picks. The cashier types the name each time.</p>}
      <div className="flex flex-wrap gap-2">
        <div className="min-w-40 flex-1"><Input value={name} maxLength={40} placeholder="Name, e.g. Extra rice" onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} /></div>
        <div className="w-32 shrink-0"><Input type="number" inputMode="decimal" step="0.01" min="0" value={price} placeholder={`Price (${currency})`} onChange={(e) => setPrice(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} /></div>
        <Button type="button" variant="secondary" icon={<Plus className="size-4" />} disabled={!name.trim() || list.length >= MAX} onClick={add}>Add</Button>
      </div>
      <p className="text-xs text-muted">Leave the price empty when it changes each time (the cashier types it). With a price, e.g. {money(1.5, currency)}, one tap adds it. Up to {MAX}.</p>
    </div>
  )
}
