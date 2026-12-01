'use client'

import { useEffect, useState } from 'react'
import type { CartLine, TableInfo } from '../menu.types'
import { CloseIcon, MinusIcon, PlusIcon } from './icons'
import { API_PREFIX } from '@/config/api'
import { ordersEndpoints } from '@/services/endpoints'

export function CartSheet({ table, cart, setCart, money, total, onClose, onPlaced }: { table: TableInfo; cart: CartLine[]; setCart: (fn: (c: CartLine[]) => CartLine[]) => void; money: (n: number) => string; total: number; onClose: () => void; onPlaced: (token: string) => void }) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [type, setType] = useState<'dine_in' | 'takeaway'>('dine_in')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('rp.guest') || '{}')
      if (saved.name) setName(saved.name)
      if (saved.phone) setPhone(saved.phone)
    } catch { /* ignore */ }
  }, [])
  const change = (key: string, d: number) => setCart((c) => c.map((l) => (l.key === key ? { ...l, qty: l.qty + d } : l)).filter((l) => l.qty > 0))

  async function place() {
    if (table.requireName && !name.trim()) return setError('Please enter your name')
    setBusy(true)
    setError(null)
    try {
      try { localStorage.setItem('rp.guest', JSON.stringify({ name, phone })) } catch { /* ignore */ }
      const res = await fetch(`${API_PREFIX}${ordersEndpoints.publicTableOrders(table.token)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type, note: note.trim() || undefined, customerName: name.trim() || undefined, customerPhone: phone.trim() || undefined, lines: cart.map((l) => ({ itemId: l.itemId, qty: l.qty, modifierIds: l.modifierIds, note: l.note || undefined })) }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error ?? 'Could not place the order. Please try again.')
      onPlaced(data.trackingToken)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return <div className="mb-sheet-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="mb-sheet mbo-cart" role="dialog" aria-modal="true" aria-labelledby="mbo-cart-title">
      <div className="mbo-cart-head">
        <div><span className="mb-sheet-category">Table {table.name}</span><h2 id="mbo-cart-title">Your order</h2></div>
        <button type="button" className="mb-sheet-close" aria-label="Close" onClick={onClose}><CloseIcon /></button>
      </div>
      <div className="mb-sheet-body">
        <ul className="mbo-lines">
          {cart.map((l) => <li key={l.key}>
            <div>
              <strong>{l.name}</strong>
              {l.modifierNames.length > 0 && <small>{l.modifierNames.join(' · ')}</small>}
              {l.note && <small>“{l.note}”</small>}
              <span>{money(l.unit * l.qty)}</span>
            </div>
            <div className="mbo-stepper small">
              <button type="button" aria-label="Less" onClick={() => change(l.key, -1)}><MinusIcon /></button>
              <b>{l.qty}</b>
              <button type="button" aria-label="More" onClick={() => change(l.key, 1)}><PlusIcon /></button>
            </div>
          </li>)}
        </ul>
        {table.allowTakeaway && <div className="mbo-seg" role="radiogroup" aria-label="Order type">
          <button type="button" className={type === 'dine_in' ? 'is-on' : ''} onClick={() => setType('dine_in')}>Eat here</button>
          <button type="button" className={type === 'takeaway' ? 'is-on' : ''} onClick={() => setType('takeaway')}>Take away</button>
        </div>}
        <div className="mbo-fields">
          <label className="mbo-note"><span>Your name{table.requireName ? '' : ' (optional)'}</span><input value={name} maxLength={60} autoComplete="name" onChange={(e) => setName(e.target.value)} /></label>
          {table.crm && <label className="mbo-note"><span>Phone for loyalty points (optional)</span><input value={phone} inputMode="tel" maxLength={20} autoComplete="tel" onChange={(e) => setPhone(e.target.value)} /></label>}
          <label className="mbo-note"><span>Note (optional)</span><input value={note} maxLength={300} placeholder="Anything we should know?" onChange={(e) => setNote(e.target.value)} /></label>
        </div>
        <div className="mb-sheet-price"><span>Total</span><strong className="mbo-total">{money(total)}</strong></div>
        <small className="mb-sheet-note">Taxes are added on your bill. You pay at the counter or to our staff.</small>
        {error && <p className="mbo-error">{error}</p>}
        <button type="button" className="mbo-primary big" disabled={busy || !cart.length} onClick={() => void place()}>{busy ? 'Sending to kitchen…' : `Place order · ${money(total)}`}</button>
      </div>
    </section>
  </div>
}
