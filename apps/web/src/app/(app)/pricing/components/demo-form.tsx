'use client'

import { useState } from 'react'
import { Button, Field, Input, Select, Textarea, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { billingEndpoints } from '@/services/endpoints'
import type { Plan } from '../pricing.types'

export function DemoForm({ plans }: { plans: Plan[] }) {
  const { toast } = useUI()
  const [form, setForm] = useState({ name: '', phone: '', email: '', restaurantName: '', area: '', planCode: '', message: '' })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await api(billingEndpoints.leads, { body: form })
      setDone(true)
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }
  if (done) return <div className="grid place-items-center rounded-[28px] border border-line bg-[#fff7ed] p-10 text-center"><div><div className="text-5xl">🙌</div><h3 className="mt-4 font-display text-2xl font-extrabold">Thank you!</h3><p className="mt-2 text-muted">Our team will contact you within one business day.</p></div></div>
  return (
    <form onSubmit={submit} className="grid h-fit gap-4 rounded-[28px] border border-line bg-white p-7 shadow-card">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name"><Input required value={form.name} onChange={set('name')} /></Field>
        <Field label="Phone"><Input required type="tel" value={form.phone} onChange={set('phone')} /></Field>
      </div>
      <Field label="Email"><Input type="email" value={form.email} onChange={set('email')} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Restaurant name"><Input value={form.restaurantName} onChange={set('restaurantName')} /></Field>
        <Field label="Area"><Input value={form.area} onChange={set('area')} placeholder="e.g. Penang" /></Field>
      </div>
      <Field label="Interested in">
        <Select value={form.planCode} onChange={set('planCode')}>
          <option value="">Not sure yet</option>
          {plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
        </Select>
      </Field>
      <Field label="Message"><Textarea value={form.message} onChange={set('message')} placeholder="Number of tables, outlets, what you use today…" /></Field>
      <Button type="submit" size="lg" loading={busy}>Schedule a free demo</Button>
    </form>
  )
}
