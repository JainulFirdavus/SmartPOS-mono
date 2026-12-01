'use client'

import { useState } from 'react'
import { FEATURES, LIMIT_LABELS, type Limits } from '@rp/shared/features'
import { Button, Field, Input, Modal, Textarea, Toggle, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { useSuper } from '../../session'
import { superBillingEndpoints } from '@/services/endpoints'
import type { Addon } from '../plans.types'

export function AddonModal({ addon, onClose, onSaved }: { addon: Partial<Addon>; onClose: () => void; onSaved: () => void }) {
  const { token } = useSuper()
  const { toast } = useUI()
  const isNew = !addon.code
  const [f, setF] = useState<Partial<Addon>>(addon)
  const save = async () => {
    try {
      const body = { name: f.name, description: f.description ?? '', monthlyPrice: Number(f.monthlyPrice), currency: f.currency ?? 'MYR', features: f.features ?? [], limitsDelta: Object.fromEntries(Object.entries(f.limitsDelta ?? {}).filter(([, v]) => v !== undefined && String(v) !== '').map(([k, v]) => [k, Number(v)])), perUnit: !!f.perUnit, isPublic: !!f.isPublic, sortOrder: Number(f.sortOrder ?? 10) }
      await api(isNew ? superBillingEndpoints.addons : superBillingEndpoints.addon(addon.code!), { method: isNew ? 'POST' : 'PUT', token, body: isNew ? { ...body, code: f.code } : body })
      toast('Add-on saved')
      onSaved()
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }
  return (
    <Modal open onClose={onClose} size="lg" title={isNew ? 'New add-on' : `Edit ${addon.name}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        {isNew && <Field label="Code" hint="lowercase, e.g. delivery_pack"><Input value={f.code ?? ''} onChange={(e) => setF({ ...f, code: e.target.value })} /></Field>}
        <Field label="Name"><Input value={f.name ?? ''} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Monthly price"><Input type="number" value={f.monthlyPrice ?? 0} onChange={(e) => setF({ ...f, monthlyPrice: e.target.value as never })} /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea value={f.description ?? ''} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <div className="sm:col-span-2"><div className="mb-2 text-sm font-semibold">Unlocks features</div><div className="flex flex-wrap gap-2">{FEATURES.map((ft) => <button key={ft.key} type="button" onClick={() => setF({ ...f, features: f.features?.includes(ft.key) ? f.features.filter((x) => x !== ft.key) : [...(f.features ?? []), ft.key] })} className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${f.features?.includes(ft.key) ? 'border-primary bg-primary-soft text-primary-deep' : 'border-line'}`}>{ft.label}</button>)}</div></div>
        <div className="sm:col-span-2"><div className="mb-2 text-sm font-semibold">Adds to limits (per unit)</div><div className="grid grid-cols-3 gap-2">{(Object.keys(LIMIT_LABELS) as (keyof Limits)[]).map((k) => <Field key={k} label={<span className="text-xs">{LIMIT_LABELS[k]}</span>}><Input type="number" value={f.limitsDelta?.[k] ?? ''} onChange={(e) => setF({ ...f, limitsDelta: { ...f.limitsDelta, [k]: e.target.value === '' ? undefined : Number(e.target.value) } })} /></Field>)}</div></div>
        <Toggle checked={!!f.perUnit} onChange={(v) => setF({ ...f, perUnit: v })} label="Sold per unit" description="Can buy more than one" />
        <Toggle checked={!!f.isPublic} onChange={(v) => setF({ ...f, isPublic: v })} label="Show on pricing page" />
      </div>
    </Modal>
  )
}
