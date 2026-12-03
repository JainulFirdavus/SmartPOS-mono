'use client'

import { useRef, useState } from 'react'
import { Button, Field, Input, Modal } from '@/components/ui'
import { cx } from '@/lib/format'

/** Quick picks set in Restaurant portal → Settings → POS. With a price, one tap adds it; without, it fills the name. */
export type CustomPreset = { name: string; price?: number | null }

type Props = { presets?: CustomPreset[]; money: (n: number) => string; onClose: () => void; onAdd: (name: string, price: number) => void }

/* ---------------- Custom item ---------------- */

export function CustomItemModal({ presets = [], money, onClose, onAdd }: Props) {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const priceBox = useRef<HTMLInputElement>(null)
  const ready = !!name.trim() && Number(price) > 0
  const add = () => { if (ready) onAdd(name.trim(), Number(price)) }

  const pick = (p: CustomPreset) => {
    if (p.price != null && p.price > 0) return onAdd(p.name, p.price)
    setName(p.name)
    priceBox.current?.focus()
    priceBox.current?.select()
  }

  return (
    <Modal open onClose={onClose} size="sm" title="Custom item" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!ready} onClick={add}>Add</Button></>}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); add() }}>
        {presets.length > 0 && (
          <div>
            <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-muted">Quick pick</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {presets.map((p, i) => {
                const fixed = p.price != null && p.price > 0
                return (
                  <button key={`${p.name}-${i}`} type="button" onClick={() => pick(p)}
                    className={cx('no-select flex min-h-14 flex-col justify-center rounded-xl border px-3 py-2 text-left leading-tight transition active:scale-[.97]',
                      name === p.name && !fixed ? 'border-primary bg-primary-soft' : 'border-line bg-surface-2 hover:border-primary')}>
                    <span className="line-clamp-2 text-sm font-bold">{p.name}</span>
                    <span className="text-xs font-semibold text-muted tabular">{fixed ? money(p.price!) : 'Enter price'}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
        <Field label="Name"><Input autoFocus={!presets.length} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Open food / misc" /></Field>
        <Field label="Price"><Input ref={priceBox} type="number" inputMode="decimal" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
