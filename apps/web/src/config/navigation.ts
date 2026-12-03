import type { ReactNode } from 'react'
import {
  Activity, BarChart3, BookOpen, Boxes, Building2, ChefHat, ClipboardList, CreditCard, DatabaseBackup, FileText, Gauge, Gift, Heart, LayoutDashboard, Layers,
  Monitor, MonitorSmartphone, ShoppingBag, TabletSmartphone, Tv, Palette, QrCode, ScrollText, Settings, ShieldCheck, SlidersHorizontal, Store, UserCog, Users, UtensilsCrossed, Vault,
} from 'lucide-react'
import type { NavGroup } from '@/components/portal-shell'
import type { FeatureKey } from '@rp/shared/features'

/** Restaurant portal side menu. Items for add-ons the plan lacks show a lock; Backups is for the owner. */
export function adminNav(opts: { has: (feature: FeatureKey) => boolean; planBadge: ReactNode; owner: boolean }): NavGroup[] {
  return [
    { items: [{ href: '/portal', label: 'Dashboard', icon: LayoutDashboard, exact: true }, { href: '/portal/orders', label: 'Live orders', icon: ClipboardList }] },
    // The selling and kitchen screens, opened in a new tab with this sign-in (no pairing needed to try or run them here).
    { title: 'Open a screen', items: [
      { href: '/pos', label: 'POS', icon: ShoppingBag, newTab: true, locked: !opts.has('pos') },
      { href: '/kds', label: 'Kitchen display', icon: ChefHat, newTab: true, locked: !opts.has('kds') },
      { href: '/ods', label: 'Order display', icon: Tv, newTab: true, locked: !opts.has('order_display') },
      { href: '/kiosk', label: 'Kiosk', icon: TabletSmartphone, newTab: true, locked: !opts.has('kiosk') },
      { href: '/pos/display', label: 'Customer display', icon: Monitor, newTab: true, locked: !opts.has('customer_display') },
    ] },
    { title: 'Menu', items: [
      { href: '/portal/menu', label: 'Menu & dishes', icon: UtensilsCrossed, exact: true },
      { href: '/portal/menu/options', label: 'Options & add-ons', icon: SlidersHorizontal },
      { href: '/portal/menu/qr', label: 'QR menu', icon: BookOpen },
      { href: '/portal/menu/design', label: 'QR menu design', icon: Palette },
      { href: '/portal/promotions', label: 'Promotions', icon: Gift },
    ] },
    { title: 'Floor', items: [{ href: '/portal/tables', label: 'Tables & QR codes', icon: QrCode }, { href: '/portal/devices', label: 'Devices', icon: MonitorSmartphone }] },
    { title: 'Sales', items: [
      { href: '/portal/invoices', label: 'Invoices', icon: FileText },
      { href: '/portal/drawer', label: 'Cash drawer & shifts', icon: Vault },
      { href: '/portal/reports', label: 'Reports', icon: BarChart3 },
      { href: '/portal/customers', label: 'Customers & loyalty', icon: Heart, locked: !opts.has('crm') },
      { href: '/portal/inventory', label: 'Inventory', icon: Boxes, locked: !opts.has('inventory') },
    ] },
    { title: 'Business', items: [
      { href: '/portal/staff', label: 'Staff & roles', icon: Users },
      { href: '/portal/outlets', label: 'Outlets', icon: Store },
      { href: '/portal/settings', label: 'Settings', icon: Settings },
      { href: '/portal/billing', label: 'Plan & billing', icon: CreditCard, badge: opts.planBadge },
      { href: '/portal/activity', label: 'Activity log', icon: ShieldCheck },
      ...(opts.owner ? [{ href: '/portal/backups', label: 'Backups', icon: DatabaseBackup }] : []),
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
      { href: '/super/backups', label: 'Backups', icon: DatabaseBackup },
      { href: '/super/health', label: 'System health', icon: Activity },
      { href: '/super/settings', label: 'Settings', icon: Settings },
    ] },
  ]
}
