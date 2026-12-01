'use client'

import { use, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Ban, CircleCheck, CreditCard, LogIn } from 'lucide-react'
import { Badge, Button, Card, CardHeader, PageHeader, Spinner, Table, Tabs, Textarea, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { useData } from '@/hooks'
import { ago, date, dateTime, money } from '@/lib/format'
import { impersonate, subTone, useSuper } from '../../session'
import { MerchantUsers } from './users'
import { superIdentityEndpoints, superBillingEndpoints } from '@/services/endpoints'
import { TABS, type Tab } from './merchant.config'
import { SubscriptionEditor } from './components/subscription-editor'
import { PaymentModal } from './components/payment-modal'

export default function MerchantDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { token } = useSuper()
  const router = useRouter()
  const { toast, confirm } = useUI()
  const { data: m, reload } = useData<any>(superIdentityEndpoints.merchant(id), token)
  const { data: s, reload: reloadSub } = useData<any>(superBillingEndpoints.subscription(id), token)
  const { data: catalog } = useData<any>(superBillingEndpoints.catalog, token)
  const [tab, setTabState] = useState<Tab>('subscription')
  // ?tab=users opens straight on a tab (e.g. from the restaurants list); switching tabs keeps the URL in sync.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab') as Tab | null
    if (t && TABS.includes(t)) setTabState(t)
  }, [])
  const setTab = (t: Tab) => { setTabState(t); router.replace(`/super/merchants/${id}${t === 'subscription' ? '' : `?tab=${t}`}`, { scroll: false }) }
  const [paying, setPaying] = useState(false)
  const [notes, setNotes] = useState('')
  useEffect(() => { if (m) setNotes(m.merchant.notes ?? '') }, [m])
  if (!m || !s || !catalog) return <Spinner />
  const merchant = m.merchant

  const setStatus = async (status: 'active' | 'suspended') => {
    if (status === 'suspended' && !(await confirm({ title: `Suspend ${merchant.name}?`, message: 'Their POS, QR menu and kiosk stop working until you reactivate the account.', danger: true, confirmLabel: 'Suspend' }))) return
    await api(superIdentityEndpoints.merchant(id), { method: 'PATCH', body: { status }, token })
    toast(status === 'suspended' ? 'Restaurant suspended' : 'Restaurant reactivated')
    void reload()
    void reloadSub()
  }

  return (
    <>
      <PageHeader eyebrow={<a href="/super/merchants" className="hover:underline">Restaurants</a>} title={merchant.name}
        subtitle={<span className="flex flex-wrap items-center gap-2">{merchant.email} · /{merchant.slug} · joined {date(merchant.createdAt)} <Badge tone={merchant.status === 'active' ? 'success' : 'danger'}>{merchant.status}</Badge><Badge tone={subTone(s.subscription.status)}>{s.entitlements.planName} · {s.subscription.status.replace('_', ' ')}</Badge></span>}
        actions={<>
          {merchant.status === 'active' ? <Button variant="secondary" icon={<Ban className="size-4" />} onClick={() => void setStatus('suspended')}>Suspend</Button> : <Button variant="success" icon={<CircleCheck className="size-4" />} onClick={() => void setStatus('active')}>Reactivate</Button>}
          <Button variant="secondary" icon={<CreditCard className="size-4" />} onClick={() => setPaying(true)}>Record payment</Button>
          <Button icon={<LogIn className="size-4" />} onClick={() => impersonate(token, id, router).catch((e) => toast(e.message, 'error'))}>Log in as</Button>
        </>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Card className="!p-4"><div className="text-xs text-muted">Monthly value</div><div className="font-display text-2xl font-extrabold">{money(s.subscription.monthlyValue)}</div></Card>
        <Card className="!p-4"><div className="text-xs text-muted">{s.subscription.status === 'trial' ? 'Trial ends' : 'Paid until'}</div><div className="font-display text-2xl font-extrabold">{date(s.subscription.status === 'trial' ? s.subscription.trialEndsAt : s.subscription.currentPeriodEnd)}</div></Card>
        <Card className="!p-4"><div className="text-xs text-muted">Outlets / users</div><div className="font-display text-2xl font-extrabold">{m.outlets.length} / {m.users.length}</div></Card>
        <Card className="!p-4"><div className="text-xs text-muted">Devices</div><div className="font-display text-2xl font-extrabold">{m.devices.filter((d: any) => d.isActive).length}</div></Card>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'subscription', label: 'Subscription & features' }, { value: 'users', label: 'Users', count: m.users.length }, { value: 'devices', label: 'Devices & outlets', count: m.devices.length }, { value: 'activity', label: 'Activity' }]} />
      {tab === 'subscription' && <SubscriptionEditor id={id} data={s} catalog={catalog} onSaved={() => { void reloadSub() }} />}
      {tab === 'users' && <MerchantUsers merchantId={id} outlets={m.outlets} token={token} onChanged={() => void reload()} />}
      {tab === 'devices' && <div className="grid gap-6">
        <Card padded={false}><Table head={['Device', 'Type', 'Outlet', 'Last seen', 'Status']}>{m.devices.map((d: any) => <tr key={d.id}><td className="font-semibold">{d.name}</td><td>{d.type}</td><td>{d.outletName}</td><td className="text-muted">{d.lastSeenAt ? ago(d.lastSeenAt) : 'never'}</td><td><Badge tone={d.isActive ? 'success' : 'neutral'}>{d.isActive ? 'active' : 'off'}</Badge></td></tr>)}</Table></Card>
        <Card><CardHeader title="Outlets" />{m.outlets.map((o: any) => <div key={o.id} className="flex justify-between border-b border-line py-2 text-sm last:border-0"><span className="font-semibold">{o.name}</span><span className="text-muted">{o.address ?? '—'}</span></div>)}</Card>
      </div>}
      {tab === 'activity' && <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card padded={false}><Table head={['When', 'Who', 'What']}>{m.audit.map((a: any) => <tr key={a.id}><td className="whitespace-nowrap text-muted">{dateTime(a.createdAt)}</td><td>{a.actorName}</td><td>{a.action} <span className="text-muted">{a.target}</span></td></tr>)}</Table></Card>
        <Card><CardHeader title="Internal notes" subtitle="Only visible to super admins" /><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-40" /><Button className="mt-3" size="sm" onClick={async () => { await api(superIdentityEndpoints.merchant(id), { method: 'PATCH', body: { notes }, token }); toast('Notes saved') }}>Save notes</Button></Card>
      </div>}
      {paying && <PaymentModal id={id} sub={s.subscription} onClose={() => setPaying(false)} onDone={() => { setPaying(false); void reloadSub() }} />}
    </>
  )
}
