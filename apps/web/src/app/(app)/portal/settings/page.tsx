'use client'

import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { Button, PageHeader, Spinner, Tabs, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { useData } from '@/hooks'
import { useAdmin } from '../session'
import { KdsSettingsTab } from './kds-settings'
import { KioskSettingsTab } from './kiosk-settings'
import { identityEndpoints, catalogEndpoints, ordersEndpoints, printEndpoints } from '@/services/endpoints'
import { type S, type Tab } from './settings.config'
import { AppearanceTab } from './tabs/appearance-tab'
import { BusinessTab } from './tabs/business-tab'
import { ChannelsTab } from './tabs/channels-tab'
import { EmailTab } from './tabs/email-tab'
import { PosTab } from './tabs/pos-tab'
import { PrinterTab } from './tabs/printer-tab'
import { TaxTab } from './tabs/tax-tab'

export default function SettingsPage() {
  const { token, me, refresh, has, previewAppearance, previewGlass } = useAdmin()
  const { toast } = useUI()
  const { data } = useData<S>(ordersEndpoints.settings, token)
  const { data: mail, reload: reloadMail } = useData<S>(printEndpoints.mail, token)
  const { data: restaurant } = useData<S>(catalogEndpoints.restaurant, token)
  const [logo, setLogo] = useState<string | null>(null)
  useEffect(() => { if (restaurant) setLogo(restaurant.logoUrl ?? null) }, [restaurant])
  useEffect(() => () => previewAppearance(null), [previewAppearance])
  useEffect(() => () => previewGlass(null), [previewGlass])
  const [s, setS] = useState<S | null>(null)
  const [m, setM] = useState<S>({})
  const [biz, setBiz] = useState<S>({})
  const [tab, setTab] = useState<Tab>('business')
  // ?tab=kds (e.g. from the dish editor's “Manage stations” link) opens that tab.
  useEffect(() => { const t = new URLSearchParams(window.location.search).get('tab'); if (t && ['business', 'appearance', 'tax', 'printer', 'pos', 'kds', 'kiosk', 'channels', 'email'].includes(t)) setTab(t as Tab) }, [])
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (data) setS(data) }, [data])
  useEffect(() => { if (mail) setM({ ...mail, recipientsText: (mail.recipients ?? []).join(', ') }) }, [mail])
  useEffect(() => setBiz({ name: me.merchant.name, legalName: me.merchant.legalName ?? '', registrationNo: me.merchant.registrationNo ?? '', email: me.merchant.email ?? '', phone: me.merchant.phone ?? '', address: me.merchant.address ?? '', timezone: me.merchant.timezone }), [me.merchant])
  if (!s) return <Spinner />
  const set = (k: string, v: unknown) => setS((x) => ({ ...x!, [k]: v }))
  const setIn = (k: string, sub: string, v: unknown) => setS((x) => ({ ...x!, [k]: { ...x![k], [sub]: v } }))

  const save = async () => {
    setBusy(true)
    try {
      if (tab === 'email') {
        await api(printEndpoints.mail, { method: 'PUT', body: { enabled: !!m.enabled, sendTime: m.sendTime ?? '22:00', recipients: String(m.recipientsText ?? '').split(/[,\s]+/).filter(Boolean) }, token })
        await reloadMail()
      } else if (tab === 'business') {
        await api(identityEndpoints.merchant, { method: 'PUT', body: { ...biz, email: biz.email || null }, token })
        await api(ordersEndpoints.settings, { method: 'PUT', body: { storeName: s.storeName, address: s.address, phone: s.phone, timezone: biz.timezone, currency: s.currency }, token })
        if (restaurant && logo !== (restaurant.logoUrl ?? null)) await api(catalogEndpoints.restaurant, { method: 'PUT', body: { logoUrl: logo }, token })
        await refresh()
      } else {
        const { storeName, address, phone, currency, timezone, ...rest } = s
        void storeName; void address; void phone; void currency; void timezone
        const body = { ...rest, taxRate: Number(s.taxRate), serviceChargeRate: Number(s.serviceChargeRate), printer: { ...s.printer, port: Number(s.printer.port), kitchenPort: Number(s.printer.kitchenPort), width: Number(s.printer.width), drawerPin: Number(s.printer.drawerPin) }, loyalty: { ...s.loyalty, pointsPerCurrency: Number(s.loyalty.pointsPerCurrency), redeemValue: Number(s.loyalty.redeemValue) } }
        setS(await api(ordersEndpoints.settings, { method: 'PUT', body, token }))
      }
      toast('Settings saved')
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }
  const testNetwork = async (target: 'receipt' | 'kitchen') => {
    try {
      await api(printEndpoints.test, { body: { target, host: target === 'kitchen' ? s.printer.kitchenHost : s.printer.host, port: Number(target === 'kitchen' ? s.printer.kitchenPort : s.printer.port), width: Number(s.printer.width) }, token })
      toast('Test page sent')
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Applies to every POS, kiosk and display of this restaurant." actions={<Button loading={busy} icon={<Save className="size-4" />} onClick={save}>Save changes</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'business', label: 'Business' }, { value: 'appearance', label: 'Appearance' }, { value: 'tax', label: 'Tax & payments' }, { value: 'printer', label: 'Receipts & printers' }, { value: 'pos', label: 'POS screen' }, { value: 'kds', label: 'Kitchen display' }, { value: 'kiosk', label: 'Kiosk screen' }, { value: 'channels', label: 'QR & kiosk' }, { value: 'email', label: 'Daily report email' }]} />

      {tab === 'business' && <BusinessTab s={s} set={set} biz={biz} setBiz={setBiz} logo={logo} setLogo={setLogo} token={token} />}
      {tab === 'appearance' && <AppearanceTab s={s} set={set} previewAppearance={previewAppearance} previewGlass={previewGlass} />}
      {tab === 'tax' && <TaxTab s={s} set={set} setIn={setIn} token={token} has={has} />}
      {tab === 'printer' && <PrinterTab s={s} set={set} setIn={setIn} onTestNetwork={testNetwork} />}
      {tab === 'pos' && <PosTab s={s} set={set} setIn={setIn} onOpenAppearance={() => setTab('appearance')} />}
      {tab === 'kds' && <KdsSettingsTab value={s.kds} onChange={(v) => set('kds', v)} />}
      {tab === 'kiosk' && <KioskSettingsTab value={s.kioskLayout} onChange={(v) => set('kioskLayout', v)} />}
      {tab === 'channels' && <ChannelsTab s={s} set={set} has={has} />}
      {tab === 'email' && <EmailTab m={m} setM={setM} smtpConfigured={!!mail?.smtpConfigured} token={token} />}
    </>
  )
}
