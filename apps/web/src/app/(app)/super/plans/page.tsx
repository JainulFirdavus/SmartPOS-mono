'use client'

import { Fragment, useEffect, useState } from 'react'
import { Plus, Save, Sparkles } from 'lucide-react'
import { FEATURES, LIMIT_LABELS, type FeatureKey, type Limits } from '@rp/shared/features'
import { Badge, Button, Card, Field, Input, PageHeader, Spinner, Textarea, Toggle, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { useData } from '@/hooks'
import { useSuper } from '../session'
import { superBillingEndpoints } from '@/services/endpoints'
import type { Addon, Plan } from './plans.types'
import { AddonModal } from './components/addon-modal'
import { NewPlanModal } from './components/new-plan-modal'

/** Edit plans, prices, the feature matrix and add-ons. The public pricing page and every restaurant's limits update immediately. */
export default function PlansEditor() {
  const { token } = useSuper()
  const { toast } = useUI()
  const { data, reload } = useData<{ plans: Plan[]; addons: Addon[] }>(superBillingEndpoints.catalog, token)
  const [plans, setPlans] = useState<Plan[]>([])
  const [addon, setAddon] = useState<Partial<Addon> | null>(null)
  const [newPlan, setNewPlan] = useState(false)
  useEffect(() => { if (data) setPlans(data.plans) }, [data])
  if (!data) return <Spinner />

  const update = (code: string, patch: Partial<Plan>) => setPlans((ps) => ps.map((p) => (p.code === code ? { ...p, ...patch } : p)))
  const toggleFeature = (code: string, f: FeatureKey) => setPlans((ps) => ps.map((p) => (p.code === code ? { ...p, features: p.features.includes(f) ? p.features.filter((x) => x !== f) : [...p.features, f] } : p)))
  const savePlan = async (p: Plan) => {
    try {
      const { code, ...body } = p
      await api(superBillingEndpoints.plan(code), { method: 'PUT', token, body: { ...body, monthlyPrice: Number(body.monthlyPrice), yearlyPrice: Number(body.yearlyPrice), sortOrder: Number(body.sortOrder), limits: Object.fromEntries(Object.entries(body.limits).map(([k, v]) => [k, Number(v)])) } })
      toast(`${p.name} saved`)
      void reload()
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }
  const groups = [...new Set(FEATURES.map((f) => f.group))]

  return (
    <>
      <PageHeader title="Plans & features" subtitle="Prices, what each plan includes and its limits. Saved changes apply to the pricing page and every restaurant on that plan right away."
        actions={<><Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => setAddon({ code: '', name: '', description: '', monthlyPrice: 0, currency: 'MYR', features: [], limitsDelta: {}, perUnit: false, isPublic: true, sortOrder: 10 })}>Add-on</Button><Button icon={<Plus className="size-4" />} onClick={() => setNewPlan(true)}>Plan</Button></>} />
      <Card padded={false} className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="p-4 text-left align-bottom text-xs font-bold uppercase text-muted">Feature</th>
              {plans.map((p) => (
                <th key={p.code} className="w-56 p-4 text-left align-top">
                  <div className="flex items-center gap-2"><Input value={p.name} onChange={(e) => update(p.code, { name: e.target.value })} className="!h-9 font-display font-bold" />{p.highlight && <Sparkles className="size-4 text-primary" />}</div>
                  <div className="mt-2 grid grid-cols-2 gap-2"><Field label={<span className="text-xs">Monthly</span>}><Input type="number" className="!h-9" value={p.monthlyPrice} onChange={(e) => update(p.code, { monthlyPrice: e.target.value as never })} /></Field><Field label={<span className="text-xs">Yearly</span>}><Input type="number" className="!h-9" value={p.yearlyPrice} onChange={(e) => update(p.code, { yearlyPrice: e.target.value as never })} /></Field></div>
                  <Textarea value={p.tagline} onChange={(e) => update(p.code, { tagline: e.target.value })} className="mt-2 !min-h-14 text-xs font-normal" />
                  <div className="mt-2 grid gap-1.5 font-normal"><Toggle checked={p.highlight} onChange={(v) => update(p.code, { highlight: v })} label={<span className="text-xs">Most popular</span>} /><Toggle checked={p.isPublic} onChange={(v) => update(p.code, { isPublic: v })} label={<span className="text-xs">On pricing page</span>} /></div>
                  <Button size="sm" className="mt-3" full icon={<Save className="size-3.5" />} onClick={() => savePlan(p)}>Save {p.name}</Button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Fragment key={g}>
                <tr className="bg-surface-2"><td colSpan={plans.length + 1} className="px-4 py-2 text-xs font-bold uppercase tracking-wide text-primary">{g}</td></tr>
                {FEATURES.filter((f) => f.group === g).map((f) => (
                  <tr key={f.key} className="border-b border-line">
                    <td className="px-4 py-2.5"><div className="font-semibold">{f.label}</div><div className="text-xs text-muted">{f.key}</div></td>
                    {plans.map((p) => <td key={p.code} className="px-4 py-2.5"><input type="checkbox" className="size-5 cursor-pointer accent-[var(--primary)]" checked={p.features.includes(f.key)} onChange={() => toggleFeature(p.code, f.key)} /></td>)}
                  </tr>
                ))}
              </Fragment>
            ))}
            <tr className="bg-surface-2"><td colSpan={plans.length + 1} className="px-4 py-2 text-xs font-bold uppercase tracking-wide text-primary">Limits (-1 = unlimited)</td></tr>
            {(Object.keys(LIMIT_LABELS) as (keyof Limits)[]).map((k) => (
              <tr key={k} className="border-b border-line"><td className="px-4 py-2.5 font-semibold">{LIMIT_LABELS[k]}</td>{plans.map((p) => <td key={p.code} className="px-4 py-2"><Input type="number" min={-1} className="!h-9 w-24" value={p.limits[k]} onChange={(e) => update(p.code, { limits: { ...p.limits, [k]: e.target.value as never } })} /></td>)}</tr>
            ))}
          </tbody>
        </table>
      </Card>

      <h2 className="mb-4 mt-10 font-display text-xl font-bold">Add-ons</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.addons.map((a) => (
          <Card key={a.code} className="cursor-pointer hover:border-primary" >
            <button className="w-full text-left" onClick={() => setAddon(a)}>
              <div className="flex items-start justify-between"><div className="font-display text-lg font-bold">{a.name}</div><Badge tone={a.isPublic ? 'success' : 'neutral'}>{a.isPublic ? 'public' : 'hidden'}</Badge></div>
              <p className="mt-1 text-sm text-muted">{a.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">{a.features.map((f) => <Badge key={f} tone="primary">{f}</Badge>)}{Object.entries(a.limitsDelta).map(([k, v]) => <Badge key={k}>+{v} {k}</Badge>)}</div>
              <div className="mt-3 font-bold">MYR {a.monthlyPrice} / month{a.perUnit ? ' each' : ''}</div>
            </button>
          </Card>
        ))}
      </div>
      {addon && <AddonModal addon={addon} onClose={() => setAddon(null)} onSaved={() => { setAddon(null); void reload() }} />}
      {newPlan && <NewPlanModal onClose={() => setNewPlan(false)} onSaved={() => { setNewPlan(false); void reload() }} />}
    </>
  )
}
