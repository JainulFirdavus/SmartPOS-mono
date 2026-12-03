'use client'

import type { Entitlements, FeatureKey } from '@rp/shared/features'
import { type RealtimeEvent } from '@/services/realtime'
import { type Appearance } from '@/components/theme'

export type Merchant = { id: string; name: string; slug: string; email: string | null; phone: string | null; address: string | null; timezone: string; status: string; legalName?: string | null; registrationNo?: string | null }

export type Outlet = { id: string; name: string; address: string | null; phone: string | null; isActive: boolean }

export type Me = { user: { id: string; name: string; role: string; email: string | null }; merchant: Merchant; outlets: Outlet[]; impersonating: string | null }

export type Ctx = {
  token: string
  me: Me
  ent: Entitlements
  has: (f: FeatureKey) => boolean
  refresh: () => Promise<void>
  signOut: () => void
  /** Super admin "log in as" session: every feature unlocked, plan limits bypassed. */
  support: boolean
  /** Subscribe to realtime events for this restaurant. Returns an unsubscribe function. */
  on: (fn: (e: RealtimeEvent) => void) => () => void
  currency: string
  /** Restaurant portal look (Settings → Appearance). `previewAppearance` shows a change live before saving. */
  appearance: Appearance
  previewAppearance: (a: Appearance | null) => void
  /** Frosted-glass popups on the portal, POS and kiosk (Settings → Appearance). `previewGlass` shows it before saving. */
  glassPopups: boolean
  previewGlass: (on: boolean | null) => void
  /** Branch shown in dashboard / orders / invoices / reports. null = all branches. */
  branch: string | null
  setBranch: (id: string | null) => void
  /** `outletId=…` for API calls, or '' for all branches. */
  branchQs: string
  /** More than one branch and this session may switch between them (a branch-bound manager may not). */
  multiBranch: boolean
  outletName: (id: string | null | undefined) => string
}
