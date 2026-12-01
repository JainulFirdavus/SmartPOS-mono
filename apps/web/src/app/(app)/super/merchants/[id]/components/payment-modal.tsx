'use client'

import { useState } from 'react'
import { Button, Field, Input, Modal, Select, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { date, money } from '@/lib/format'
import { useSuper } from '../../../session'
import { superBillingEndpoints } from '@/services/endpoints'

export function PaymentModal({ id, sub, onClose, onDone }: { id: string; sub: any; onClose: () => void; onDone: () => void }) {
  const { token } = useSuper()
  const { toast } = useUI()
  const [f, setF] = useState({ amount: '', method: 'bank_transfer', reference: '', notes: '', months: sub.cycle === 'yearly' ? 12 : 1 })
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      await api(superBillingEndpoints.subscriptionPayments(id), { token, body: { amount: f.amount === '' ? undefined : Number(f.amount), method: f.method, reference: f.reference || undefined, notes: f.notes || undefined, months: Number(f.months) } })
      toast('Payment recorded — subscription extended')
      onDone()
    } catch (e) {
      toast((e as Error).message, 'error')
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title="Record payment" subtitle={`Extends the paid period from ${date(sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) > new Date() ? sub.currentPeriodEnd : new Date().toISOString())}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Record payment</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount" hint={`Empty = ${money(sub.monthlyValue * f.months)}`}><Input type="number" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field label="Months"><Input type="number" min={1} max={36} value={f.months} onChange={(e) => setF({ ...f, months: Number(e.target.value) })} /></Field>
        <Field label="Method"><Select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{['bank_transfer', 'cash', 'card', 'online', 'other'].map((m) => <option key={m} value={m}>{m.replace('_', ' ')}</option>)}</Select></Field>
        <Field label="Reference"><Input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>
        <Field label="Notes" className="sm:col-span-2"><Input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
