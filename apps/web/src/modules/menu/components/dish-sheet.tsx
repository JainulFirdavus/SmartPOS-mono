'use client'

import { useState } from 'react'
import type { ReactNode } from 'react'
import type { MenuItem } from '../types'
import type { ModifierGroup, Selected } from '../menu.types'
import { categorySymbol, pricing } from '../menu.utils'
import { CloseIcon, MinusIcon, PlusIcon } from './icons'
import { DishBadges } from './dish-parts'

export function DishSheet({ selected, groups, ordering, priceText, money, onClose, onAdd }: { selected: Selected; groups: ModifierGroup[]; ordering: boolean; priceText: (i: MenuItem) => ReactNode; money: (n: number) => string; onClose: () => void; onAdd: (qty: number, modifierIds: string[], note: string) => void }) {
  const [qty, setQty] = useState(1)
  const [picked, setPicked] = useState<Record<string, string[]>>({})
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const item = selected.item
  const { discount, sale } = pricing(item)
  const extras = groups.flatMap((g) => g.modifiers.filter((m) => picked[g.id]?.includes(m.id))).reduce((s, m) => s + m.priceDelta, 0)
  const unit = Math.round((sale + extras) * 100) / 100

  const toggle = (g: ModifierGroup, id: string) => {
    setError(null)
    setPicked((p) => {
      const cur = p[g.id] ?? []
      if (g.maxSelect === 1) return { ...p, [g.id]: cur[0] === id && g.minSelect === 0 ? [] : [id] }
      if (cur.includes(id)) return { ...p, [g.id]: cur.filter((x) => x !== id) }
      if (cur.length >= g.maxSelect) return p
      return { ...p, [g.id]: [...cur, id] }
    })
  }
  const submit = () => {
    const missing = groups.find((g) => (picked[g.id]?.length ?? 0) < g.minSelect)
    if (missing) return setError(`Please choose ${missing.name.toLowerCase()}`)
    onAdd(qty, Object.values(picked).flat(), note)
  }

  return <div className="mb-sheet-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="mb-sheet" role="dialog" aria-modal="true" aria-labelledby="mb-sheet-title">
      <div className="mb-sheet-media">
        {item.imageUrl ? <img src={item.imageUrl} alt={item.name} /> : <span aria-hidden="true">{categorySymbol(selected.category.name)}</span>}
        <span className="mb-sheet-grabber" aria-hidden="true" />
        <button type="button" className="mb-sheet-close" aria-label="Close dish details" autoFocus onClick={onClose}><CloseIcon /></button>
      </div>
      <div className="mb-sheet-body">
        <span className="mb-sheet-category">{selected.category.name}</span>
        <h2 id="mb-sheet-title">{item.name}</h2>
        <DishBadges item={item} />
        {item.description && <p>{item.description}</p>}
        <div className="mb-sheet-price">
          <div className={`mb-price ${discount ? 'is-sale' : ''}`}>{priceText(item)}</div>
          {discount > 0 && <span className="mb-sheet-save">Save {discount}%</span>}
        </div>
        {ordering && item.isAvailable !== false && <>
          {groups.map((g) => <fieldset className="mbo-group" key={g.id}>
            <legend>{g.name}<small>{g.minSelect > 0 ? 'Required' : 'Optional'}{g.maxSelect > 1 ? ` · up to ${g.maxSelect}` : ''}</small></legend>
            {g.modifiers.filter((m) => m.isAvailable).map((m) => {
              const on = picked[g.id]?.includes(m.id) ?? false
              return <button type="button" key={m.id} className={`mbo-option ${on ? 'is-on' : ''}`} onClick={() => toggle(g, m.id)} aria-pressed={on}>
                <span className={`mbo-check ${g.maxSelect === 1 ? 'radio' : ''}`} aria-hidden="true" />
                <span>{m.name}</span>
                {m.priceDelta !== 0 && <em>{m.priceDelta > 0 ? '+' : ''}{money(m.priceDelta)}</em>}
              </button>
            })}
          </fieldset>)}
          <label className="mbo-note"><span>Note for the kitchen</span><input value={note} maxLength={120} placeholder="e.g. less oil, no onion" onChange={(e) => setNote(e.target.value)} /></label>
          {error && <p className="mbo-error">{error}</p>}
          <div className="mbo-add-row">
            <div className="mbo-stepper">
              <button type="button" aria-label="Less" onClick={() => setQty((q) => Math.max(1, q - 1))}><MinusIcon /></button>
              <b>{qty}</b>
              <button type="button" aria-label="More" onClick={() => setQty((q) => Math.min(99, q + 1))}><PlusIcon /></button>
            </div>
            <button type="button" className="mbo-primary" onClick={submit}>Add to order · {money(unit * qty)}</button>
          </div>
        </>}
        {item.isAvailable === false && <p className="mbo-error">Sold out right now.</p>}
        <small className="mb-sheet-note">Please ask our team about allergens or dietary needs before ordering.</small>
      </div>
    </section>
  </div>
}
