'use client'

import { useEffect, useMemo, useState } from 'react'
import { Banknote, CheckCircle2, CreditCard, Delete, QrCode } from 'lucide-react'
import { priceBill, round2, type PaymentMethod } from '@rp/shared/money'
import { Button, Input, Modal } from '@/components/ui'
import { cx } from '@/lib/format'
import type { Settings } from '../cart.types'

export /* ---------------- Payment (ported from POS PaymentModal) ---------------- */

const METHODS: { id: PaymentMethod; label: string; icon: typeof Banknote }[] = [
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'qr', label: 'DuitNow QR', icon: QrCode },
]

export const KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', 'del']

export function PaymentModal({ subtotal, discount, settings, money, crm, onClose, onPay, onCustomerPrompt }: { subtotal: number; discount: number; settings: Settings; money: (n: number) => string; crm: boolean; onClose: () => void; onPay: (p: { method: PaymentMethod; paid: number; customerPhone?: string; customerName?: string }) => Promise<void>; onCustomerPrompt?: (method: PaymentMethod | null, amount: number) => void }) {
  const methods = METHODS.filter((m) => settings.paymentMethods?.[m.id])
  const [method, setMethod] = useState<PaymentMethod>(methods[0]?.id ?? 'cash')
  const [tendered, setTendered] = useState('')
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const pricing = useMemo(() => priceBill(subtotal, { discount, paymentMethod: method, paid: Number(tendered) || undefined }, { taxRate: Number(settings.taxRate), taxLabel: settings.taxLabel, serviceChargeRate: Number(settings.serviceChargeRate), cashRounding: settings.cashRounding }), [subtotal, discount, method, tendered, settings])
  const total = pricing.total
  const paid = method === 'cash' ? Number(tendered || 0) : total
  const change = Math.max(0, round2(paid - total))
  const canPay = !busy && (method !== 'cash' || paid >= total - 0.001)
  const quick = useMemo(() => [...new Set([total, ...[5, 10, 20, 50, 100].map((n) => Math.ceil(total / n) * n)])].filter((v) => v > 0).slice(0, 5), [total])
  useEffect(() => { onCustomerPrompt?.(method, total); return () => onCustomerPrompt?.(null, 0) }, [method, total, onCustomerPrompt])
  const press = (k: string) => setTendered((t) => {
    if (k === 'del') return t.slice(0, -1)
    if (k === '.' && t.includes('.')) return t
    if (t.includes('.') && t.split('.')[1].length >= 2) return t
    if (t.length >= 9) return t
    return t === '0' && k !== '.' ? k : t + k
  })
  const submit = async () => {
    if (!canPay) return
    setBusy(true)
    try {
      await onPay({ method, paid: method === 'cash' ? paid : total, customerPhone: phone || undefined, customerName: name || undefined })
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      if (method === 'cash' && /^[\d.]$/.test(e.key)) press(e.key)
      else if (method === 'cash' && e.key === 'Backspace') press('del')
      else if (e.key === 'Enter') { e.preventDefault(); void submit() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <Modal open onClose={onClose} size="xl" title="Take payment">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="grid content-start gap-3">
          <div className="rounded-3xl bg-surface-2 p-5">
            <div className="grid gap-1 text-sm">
              <div className="flex justify-between"><span className="text-muted">Subtotal</span><span>{money(pricing.subtotal)}</span></div>
              {pricing.discount > 0 && <div className="flex justify-between text-success"><span>Discount</span><span>-{money(pricing.discount)}</span></div>}
              {pricing.serviceCharge > 0 && <div className="flex justify-between"><span className="text-muted">Service charge</span><span>{money(pricing.serviceCharge)}</span></div>}
              {pricing.taxRate > 0 && <div className="flex justify-between"><span className="text-muted">{pricing.taxLabel} {pricing.taxRate}%</span><span>{money(pricing.tax)}</span></div>}
              {pricing.rounding !== 0 && <div className="flex justify-between"><span className="text-muted">Rounding</span><span>{money(pricing.rounding)}</span></div>}
            </div>
            <div className="mt-3 flex items-end justify-between border-t border-line pt-3"><span className="font-bold">Total</span><span className="font-display text-4xl font-extrabold tabular">{money(total)}</span></div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {methods.map((m) => <button key={m.id} onClick={() => setMethod(m.id)} className={cx('flex h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 font-bold transition', method === m.id ? 'border-primary bg-primary-soft text-primary' : 'border-line hover:bg-surface-2')}><m.icon className="size-6" />{m.label}</button>)}
          </div>
          {crm && <div className="grid grid-cols-2 gap-2"><Input placeholder="Customer phone (points)" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /><Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} /></div>}
        </div>
        <div className="grid content-start gap-3">
          {method === 'cash' ? <>
            <div className="flex items-end justify-between rounded-2xl border-2 border-line px-4 py-3"><span className="text-sm text-muted">Received</span><span className="font-display text-3xl font-extrabold tabular">{money(Number(tendered) || 0)}</span></div>
            <div className="flex flex-wrap gap-2">{quick.map((q) => <Button key={q} variant="soft" size="sm" onClick={() => setTendered(String(q))}>{money(q)}</Button>)}</div>
            <div className="grid grid-cols-3 gap-2">{KEYS.map((k) => <button key={k} onClick={() => press(k)} className="no-select h-14 rounded-2xl bg-surface-2 text-xl font-bold transition active:scale-95 hover:bg-line">{k === 'del' ? <Delete className="mx-auto size-5" /> : k}</button>)}</div>
            <div className={cx('flex justify-between rounded-2xl px-4 py-3 font-bold', paid >= total ? 'bg-success-soft text-success' : 'bg-surface-2 text-muted')}><span>Change</span><span className="font-display text-2xl tabular">{money(change)}</span></div>
          </> : method === 'qr' ? (
            <div className="grid place-items-center gap-3 rounded-3xl bg-white p-6 text-center text-stone-800">
              {settings.duitnowQrImage ? <img src={settings.duitnowQrImage} alt="DuitNow QR" className="size-56 object-contain" /> : <QrCode className="size-24 text-stone-300" />}
              <div className="text-sm">The customer scans the QR to pay <b>{money(total)}</b>.<br />It is also shown on the customer display.</div>
            </div>
          ) : (
            <div className="grid place-items-center gap-3 rounded-3xl bg-surface-2 p-10 text-center"><CreditCard className="size-14 text-primary" /><div className="text-sm text-muted">Charge <b className="text-ink">{money(total)}</b> on the card terminal, then confirm here.</div></div>
          )}
          <Button size="xl" variant="success" disabled={!canPay} loading={busy} icon={<CheckCircle2 className="size-6" />} onClick={submit}>{method === 'cash' ? (paid >= total ? `Complete · change ${money(change)}` : 'Enter amount received') : 'Payment received'}</Button>
        </div>
      </div>
    </Modal>
  )
}
