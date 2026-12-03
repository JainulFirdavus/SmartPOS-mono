'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import { Logo } from '@/components/marketing'
import { PortalShell } from '@/components/portal-shell'
import { DEFAULT_APPEARANCE, ThemeRoot } from '@/components/theme'
import { Badge, Spinner, useUI } from '@/components/ui'
import { beep } from '@/lib/sound'
import { SUPPORT_SCREENS, adminNav } from '@/config/navigation'
import { AdminSessionProvider, useAdmin } from './session'

function Shell({ children }: { children: ReactNode }) {
  const { me, ent, has, signOut, support } = useAdmin()
  const planBadge = <Badge tone={ent.active ? (ent.status === 'trial' ? 'warning' : 'success') : 'danger'} className="!px-2 !py-0.5 text-[10px]">{ent.status === 'trial' ? 'Trial' : ent.planName}</Badge>
  const nav = adminNav({ has, planBadge, owner: me.user.role === 'owner' || support })
  const banner = (
    <>
      {support && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 bg-[#0b1120] px-4 py-2 text-sm text-white">
          <span>Support view of <b>{me.merchant.name}</b> · full access, plan limits bypassed</span>
          <span className="flex flex-wrap gap-1.5">
            {SUPPORT_SCREENS.map((sc) => <a key={sc.href} href={sc.href} target="_blank" rel="noreferrer" className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold hover:bg-white/20">{sc.label}</a>)}
          </span>
          <button onClick={signOut} className="rounded-lg bg-white/15 px-3 py-1 text-xs font-bold hover:bg-white/25">Exit support view</button>
        </div>
      )}
      {!ent.active && <div className="bg-danger px-4 py-2 text-center text-sm font-semibold text-white">Your subscription is not active — selling screens are paused{support ? ' for staff (support view still works)' : ''}. <Link href="/portal/billing" className="underline">Renew now</Link></div>}
      {ent.active && ent.status === 'trial' && ent.trialEndsAt && <div className="bg-primary-soft px-4 py-2 text-center text-sm font-semibold text-primary-deep">Free trial · {Math.max(0, Math.ceil((new Date(ent.trialEndsAt).getTime() - Date.now()) / 864e5))} days left on {ent.planName}. <Link href="/portal/billing" className="underline">Choose a plan</Link></div>}
    </>
  )
  return (
    <PortalShell
      brand={<span className="grid gap-0.5"><Logo size="sm" /><span className="text-[10px] font-bold uppercase tracking-[.16em] text-faint">Restaurant portal</span></span>}
      nav={nav}
      user={{ name: me.user.name, sub: me.merchant.name }}
      onSignOut={signOut}
      banner={banner}
      footer={<div className="px-3 pb-3">
        {/* The general menu link is view-only: orders need a table, so ordering is tried from a table's QR link. */}
        <a href={`/menu/${me.merchant.slug}`} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-xl border border-line px-3 py-2.5 text-sm font-semibold hover:bg-surface-2">View menu (browse only) <ExternalLink className="size-4 text-muted" /></a>
        <Link href="/portal/tables" className="mt-1.5 block px-1 text-xs text-muted hover:text-primary">To try ordering, open a table’s QR link under Tables & QR codes</Link>
      </div>}
    >
      {children}
    </PortalShell>
  )
}

function Notifier({ children }: { children: ReactNode }) {
  const { toast } = useUI()
  return (
    <AdminSessionProvider
      fallback={<ThemeRoot theme="admin" appearance={DEFAULT_APPEARANCE.admin}><Spinner className="min-h-dvh" label="Loading your restaurant…" /></ThemeRoot>}
      onEvent={(e) => {
        if (e.type === 'order.created' && e.data?.order?.status === 'pending') {
          beep(2)
          toast(`New ${e.data.order.channel === 'KIOSK' ? 'kiosk' : 'QR'} order #${e.data.order.number}${e.data.order.tableName ? ` · ${e.data.order.tableName}` : ''}`, 'info')
        }
        if (e.type === 'table.call') toast(`${e.data.tableName}: ${e.data.reason === 'bill' ? 'asks for the bill' : 'calls a waiter'}`, 'warning')
      }}
    >
      <Themed><Shell>{children}</Shell></Themed>
    </AdminSessionProvider>
  )
}

/** The restaurant's chosen look: Aurora or Classic, light / dark / auto, accent colour (Settings → Appearance). */
function Themed({ children }: { children: ReactNode }) {
  const { appearance, glassPopups } = useAdmin()
  return <ThemeRoot theme="admin" appearance={appearance} glass={glassPopups}>{children}</ThemeRoot>
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <Notifier>{children}</Notifier>
}
