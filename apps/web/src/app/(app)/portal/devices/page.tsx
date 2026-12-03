'use client'

import { useCallback, useState } from 'react'
import { MonitorSmartphone, Plus, Trash2 } from 'lucide-react'
import { DEVICE_TYPES, LIMIT_LABELS, type Limits } from '@rp/shared/features'
import { Button, Card, EmptyState, IconButton, PageHeader, Spinner, Table, Toggle, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { useData } from '@/hooks'
import { ago } from '@/lib/format'
import { useAdmin, useAdminEvents } from '../session'
import { identityEndpoints } from '@/services/endpoints'
import type { Code, Device } from './devices.types'
import { ICON } from './devices.config'
import { AddDevice } from './components/add-device'
import { CodeModal } from './components/code-modal'

export default function DevicesPage() {
  const { token, ent, has, me } = useAdmin()
  const { toast, confirm } = useUI()
  const { data, loading, reload } = useData<{ devices: Device[]; pendingCodes: Code[]; usage: Record<string, number> }>(identityEndpoints.devices, token)
  useAdminEvents(['device.changed'], useCallback(() => void reload(), [reload]))
  const [adding, setAdding] = useState(false)
  const [code, setCode] = useState<Code | null>(null)

  const limit = (k: keyof Limits) => (ent.limits[k] === -1 ? '∞' : ent.limits[k])
  return (
    <>
      <PageHeader title="Devices" subtitle="Turn any tablet, phone, PC or TV into a POS, kiosk, kitchen display or customer display. Open the web app on it, choose “Pair this device” and enter a code from here."
        actions={<Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>Add device</Button>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {(['pos_terminals', 'kiosks', 'kds_screens'] as const).map((k) => (
          <Card key={k} className="!p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted">{LIMIT_LABELS[k]}</div>
            <div className="mt-1 font-display text-2xl font-extrabold">{data?.usage[k] ?? 0} <span className="text-base text-muted">/ {limit(k)}</span></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-primary" style={{ width: `${ent.limits[k] === -1 ? 10 : Math.min(100, ((data?.usage[k] ?? 0) / Math.max(1, ent.limits[k])) * 100)}%` }} /></div>
          </Card>
        ))}
      </div>
      {data?.pendingCodes?.length ? (
        <Card className="mb-6 border-primary/30 bg-primary-soft/40">
          <div className="mb-2 text-sm font-bold">Waiting to be paired</div>
          <div className="flex flex-wrap gap-3">{data.pendingCodes.map((c) => <button key={c.code} onClick={() => setCode(c)} className="rounded-2xl border border-line bg-surface px-4 py-2 text-left"><div className="font-display text-xl font-extrabold tracking-[.2em]">{c.code}</div><div className="text-xs text-muted">{c.name} · {c.type}</div></button>)}</div>
        </Card>
      ) : null}
      <Card padded={false}>
        {loading && !data ? <Spinner /> : data?.devices.length ? (
          <Table head={['Device', 'Type', 'Outlet', 'Last seen', 'Active', '']}>
            {data.devices.map((d) => {
              const Icon = ICON[d.type]
              const online = d.lastSeenAt && Date.now() - new Date(d.lastSeenAt).getTime() < 10 * 60000
              return (
                <tr key={d.id}>
                  <td><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary-deep"><Icon className="size-5" /></span><div><div className="font-semibold">{d.name}</div><div className="max-w-56 truncate text-xs text-muted">{d.userAgent?.replace(/^Mozilla\/5.0 /, '') ?? '—'}</div></div></div></td>
                  <td>{DEVICE_TYPES.find((t) => t.type === d.type)?.label}</td>
                  <td>{d.outletName}</td>
                  <td><span className="flex items-center gap-1.5 text-sm"><span className={`size-2 rounded-full ${online ? 'bg-success' : 'bg-faint'}`} />{d.lastSeenAt ? ago(d.lastSeenAt) : 'never'}</span></td>
                  <td><Toggle checked={d.isActive} onChange={async (v) => { try { await api(identityEndpoints.device(d.id), { method: 'PUT', body: { isActive: v }, token }); void reload() } catch (e) { toast((e as Error).message, 'error') } }} /></td>
                  <td className="text-right"><IconButton label="Remove" onClick={async () => { if (await confirm({ title: `Remove ${d.name}?`, message: 'The screen is signed out and needs a new code to pair again.', danger: true, confirmLabel: 'Remove' })) { await api(identityEndpoints.device(d.id), { method: 'DELETE', token }); void reload() } }}><Trash2 className="size-4" /></IconButton></td>
                </tr>
              )
            })}
          </Table>
        ) : <EmptyState icon={<MonitorSmartphone className="size-6" />} title="No devices paired yet" action={<Button onClick={() => setAdding(true)}>Pair your first POS</Button>}>Pair the counter PC as a POS, a tablet as the kiosk and the kitchen TV as the KDS.</EmptyState>}
      </Card>
      {adding && <AddDevice outlets={me.outlets} has={has} onClose={() => setAdding(false)} onCreated={(c) => { setAdding(false); setCode(c); void reload() }} />}
      {code && <CodeModal code={code} onClose={() => { setCode(null); void reload() }} />}
    </>
  )
}
