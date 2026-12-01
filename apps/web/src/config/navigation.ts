import type { ReactNode } from 'react'
import {
  Activity, BarChart3, BookOpen, Boxes, Building2, ClipboardList, CreditCard, FileText, Gauge, Gift, Heart, LayoutDashboard, Layers,
  MonitorSmartphone, Palette, QrCode, ScrollText, Settings, ShieldCheck, SlidersHorizontal, Store, UserCog, Users, UtensilsCrossed, Vault,
} from 'lucide-react'
import type { NavGroup } from '@/components/portal-shell'
import type { FeatureKey } from '@rp/shared/features'

/** Restaurant admin side menu. Items for add-ons the plan lacks show a lock. */
export function adminNav(opts: { has: (feature: FeatureKey) => boolean; planBadge: ReactNode }): NavGroup[] {
  return [
    { items: [{ href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true }, { href: '/admin/orders', label: 'Live orders', icon: ClipboardList }] },
    { title: 'Menu', items: [
      { href: '/admin/menu', label: 'Menu & dishes', icon: UtensilsCrossed, exact: true },
      { href: '/admin/menu/options', label: 'Options & add-ons', icon: SlidersHorizontal },
      { href: '/admin/menu/qr', label: 'QR menu', icon: BookOpen },
      { href: '/admin/menu/design', label: 'QR menu design', icon: Palette },
      { href: '/admin/promotions', label: 'Promotions', icon: Gift },
    ] },
    { title: 'Floor', items: [{ href: '/admin/tables', label: 'Tables & QR codes', icon: QrCode }, { href: '/admin/devices', label: 'Devices', icon: MonitorSmartphone }] },
    { title: 'Sales', items: [
      { href: '/admin/invoices', label: 'Invoices', icon: FileText },
      { href: '/admin/drawer', label: 'Cash drawer & shifts', icon: Vault },
      { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
      { href: '/admin/customers', label: 'Customers & loyalty', icon: Heart, locked: !opts.has('crm') },
      { href: '/admin/inventory', label: 'Inventory', icon: Boxes, locked: !opts.has('inventory') },
    ] },
    { title: 'Business', items: [
      { href: '/admin/staff', label: 'Staff & roles', icon: Users },
      { href: '/admin/outlets', label: 'Outlets', icon: Store },
      { href: '/admin/settings', label: 'Settings', icon: Settings },
      { href: '/admin/billing', label: 'Plan & billing', icon: CreditCard, badge: opts.planBadge },
      { href: '/admin/activity', label: 'Activity log', icon: ShieldCheck },
    ] },
  ]
}

/** Screens a support session can open directly, without pairing a device. */
export const SUPPORT_SCREENS = [
  { href: '/pos', label: 'POS' },
  { href: '/kds', label: 'Kitchen' },
  { href: '/ods', label: 'Order display' },
  { href: '/kiosk', label: 'Kiosk' },
  { href: '/pos/display', label: 'Customer display' },
]

/** Super admin side menu. `pendingBadge` marks open plan requests and new leads. */
export function superNav(opts: { pendingBadge?: ReactNode }): NavGroup[] {
  return [
    { items: [{ href: '/super', label: 'Overview', icon: Gauge, exact: true }] },
    { title: 'Customers', items: [{ href: '/super/merchants', label: 'Restaurants', icon: Building2 }, { href: '/super/billing', label: 'Billing & requests', icon: CreditCard, badge: opts.pendingBadge }] },
    { title: 'Product', items: [{ href: '/super/plans', label: 'Plans & features', icon: Layers }] },
    { title: 'Platform', items: [
      { href: '/super/users', label: 'Super admins', icon: UserCog },
      { href: '/super/devices', label: 'All devices', icon: MonitorSmartphone },
      { href: '/super/audit', label: 'Audit log', icon: ScrollText },
      { href: '/super/health', label: 'System health', icon: Activity },
      { href: '/super/settings', label: 'Settings', icon: Settings },
    ] },
  ]
}
