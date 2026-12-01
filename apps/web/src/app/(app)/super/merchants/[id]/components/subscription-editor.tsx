'use client'

import { useState } from 'react'
import { Save } from 'lucide-react'
import { FEATURES, LIMIT_LABELS, type FeatureKey, type Limits } from '@rp/shared/features'
import { Badge, Button, Card, CardHeader, Field, Input, Select, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { date, money } from '@/lib/format'
import { useSuper } from '../../../session'
import { superBillingEndpoints } from '@/services/endpoints'

export function SubscriptionEditor({ id, data, catalog, onSaved }: { id: string; data: any; catalog: any; onSaved: () => void }) {
  const { token } = useSuper()
  const { toast } = useUI()
  const sub = data.subscription
  const toDate = (d?: string | null) => (d ? new Date(d).toISOString().slice(0, 10) : '')
  const [f, setF] = useState({ planCode: sub.planCode, cycle: sub.cycle, status: sub.status, trialEndsAt: toDate(sub.trialEndsAt), currentPeriodEnd: toDate(sub.currentPeriodEnd), graceDays: sub.graceDays, customPrice: sub.customPrice ?? '', notes: sub.notes ?? '' })
  const [add, setAdd] = useState<FeatureKey[]>(sub.featuresAdd ?? [])
  const [remove, setRemove] = useState<FeatureKey[]>(sub.featuresRemove ?? [])
  const [limits, setLimits] = useState<Partial<Limits>>(sub.limitsOverride ?? {})
  const [addons, setAddons] = useState<Record<string, number>>(Object.fromEntries(data.addons.map((a: any) => [a.addonCode, a.quantity])))
  const [busy, setBusy] = useState(false)
  const plan = catalog.plans.find((p: any) => p.code === f.planCode)
  const save = async () => {
    setBusy(true)
    try {
      await api(superBillingEndpoints.subscription(id), { method: 'PATCH', token, body: {
        planCode: f.planCode, cycle: f.cycle, status: f.status, graceDays: Number(f.graceDays), notes: f.notes || null,
        trialEndsAt: f.trialEndsAt ? `${f.trialEndsAt}T23:59:59` : null, currentPeriodEnd: f.currentPeriodEnd ? `${f.currentPeriodEnd}T23:59:59` : null,
        customPrice: f.customPrice === '' ? null : Number(f.customPrice), featuresAdd: add, featuresRemove: remove,
        limitsOverride: Object.fromEntries(Object.entries(limits).filter(([, v]) => v !== undefined && v !== null && String(v) !== '').map(([k, v]) => [k, Number(v)])),
        addons: Object.entries(addons).filter(([, q]) => q > 0).map(([code, quantity]) => ({ code, quantity })),
      } })
      toast('Subscription saved — the restaurant sees it immediately')
      onSaved()
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }
  const featureState = (k: FeatureKey) => (remove.includes(k) ? 'off' : add.includes(k) ? 'on' : plan?.features.includes(k) ? 'plan' : 'none')
  const cycleFeature = (k: FeatureKey) => {
    const st = featureState(k)
    if (st === 'plan') { setRemove([...remove, k]); return }
    if (st === 'off') { setRemove(remove.filter((x) => x !== k)); return }
    if (st === 'none') { setAdd([...add, k]); return }
    setAdd(add.filter((x) => x !== k))
  }
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
      <Card>
        <CardHeader title="Plan & status" action={<Button loading={busy} icon={<Save className="size-4" />} onClick={save}>Save</Button>} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Plan"><Select value={f.planCode} onChange={(e) => setF({ ...f, planCode: e.target.value })}>{catalog.plans.map((p: any) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select></Field>
          <Field label="Billing cycle"><Select value={f.cycle} onChange={(e) => setF({ ...f, cycle: e.target.value })}><option value="monthly">Monthly</option><option value="yearly">Yearly</option></Select></Field>
          <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{['trial', 'active', 'past_due', 'suspended', 'cancelled'].map((x) => <option key={x} value={x}>{x.replace('_', ' ')}</option>)}</Select></Field>
          <Field label="Custom monthly price" hint="Empty = plan price"><Input type="number" step="0.01" value={f.customPrice} onChange={(e) => setF({ ...f, customPrice: e.target.value })} /></Field>
          <Field label="Trial ends"><Input type="date" value={f.trialEndsAt} onChange={(e) => setF({ ...f, trialEndsAt: e.target.value })} /></Field>
          <Field label="Paid until"><Input type="date" value={f.currentPeriodEnd} onChange={(e) => setF({ ...f, currentPeriodEnd: e.target.value })} /></Field>
          <Field label="Grace days after due date"><Input type="number" min={0} max={60} value={f.graceDays} onChange={(e) => setF({ ...f, graceDays: Number(e.target.value) })} /></Field>
          <Field label="Notes"><Input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        </div>
        <div className="mt-6 text-sm font-bold">Add-ons</div>
        <div className="mt-2 grid gap-2">{catalog.addons.map((a: any) => <div key={a.code} className="flex items-center justify-between rounded-xl bg-surface-2 px-4 py-2 text-sm"><span>{a.name} <span className="text-muted">· {money(a.monthlyPrice)}/mo</span></span><Input type="number" min={0} max={a.perUnit ? 99 : 1} className="!h-9 w-20" value={addons[a.code] ?? 0} onChange={(e) => setAddons({ ...addons, [a.code]: Number(e.target.value) })} /></div>)}</div>
      </Card>
      <Card>
        <CardHeader title="Features & limits" subtitle="Tap a feature to override the plan for this restaurant only" />
        <div className="grid gap-1.5 sm:grid-cols-2">
          {FEATURES.map((ft) => {
            const st = featureState(ft.key)
            return <button key={ft.key} onClick={() => cycleFeature(ft.key)} className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-left text-sm hover:bg-surface-2"><span>{ft.label}</span><Badge tone={st === 'plan' ? 'success' : st === 'on' ? 'primary' : st === 'off' ? 'danger' : 'neutral'}>{st === 'plan' ? 'in plan' : st === 'on' ? 'added' : st === 'off' ? 'removed' : '—'}</Badge></button>
          })}
        </div>
        <div className="mt-6 text-sm font-bold">Limit overrides <span className="font-normal text-muted">(empty = plan + add-ons, -1 = unlimited)</span></div>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">{(Object.keys(LIMIT_LABELS) as (keyof Limits)[]).map((k) => <Field key={k} label={LIMIT_LABELS[k]}><Input type="number" min={-1} placeholder={String(data.entitlements.limits[k])} value={limits[k] ?? ''} onChange={(e) => setLimits({ ...limits, [k]: e.target.value === '' ? undefined : Number(e.target.value) })} /></Field>)}</div>
        <div className="mt-6 text-sm font-bold">Payments</div>
        <div className="mt-2 grid gap-1 text-sm">{data.payments.length ? data.payments.map((p: any) => <div key={p.id} className="flex justify-between border-b border-line py-1.5"><span>{date(p.paidAt)} · {p.method.replace('_', ' ')}{p.reference ? ` · ${p.reference}` : ''}</span><b>{money(p.amount, p.currency)}</b></div>) : <span className="text-muted">No payments yet</span>}</div>
      </Card>
    </div>
  )
}
