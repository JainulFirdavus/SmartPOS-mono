import type { Channel, OrderType } from './orders'

/* ---- Kitchen display colours (Settings → Kitchen display) ---- */

export type KdsColorBy = 'type' | 'channel' | 'station' | 'off'
export type KdsStation = { key: string; name: string; color: string }
/** start_done: tap an item to start cooking it, tap again when done (both timed). done_only: one tap marks it done. */
export type KdsItemFlow = 'start_done' | 'done_only'
/** Kitchen / order display layout: tickets as a grid (three sizes) or as a list. */
export type DisplayLayout = 'grid' | 'list'
export type DisplayGrid = 'compact' | 'standard' | 'large'
export type DisplayView = { layout: DisplayLayout; grid: DisplayGrid }
export const DISPLAY_GRIDS: { value: DisplayGrid; label: string; kds: string; ods: string }[] = [
  { value: 'compact', label: 'Compact', kds: 'Small tickets, most orders on screen', ods: 'Many small numbers' },
  { value: 'standard', label: 'Standard', kds: 'Balanced size for most kitchens', ods: 'Medium numbers' },
  { value: 'large', label: 'Large', kds: 'Big text, readable from a distance', ods: 'Huge numbers for a big TV' },
]
export type KdsSettings = {
  colorBy: KdsColorBy; itemFlow: KdsItemFlow; types: Record<OrderType, string>; channels: Record<Channel, string>; stations: KdsStation[]
  /** Show "PAID" / "NOT PAID" on kitchen tickets. */
  showPayment: boolean
  /** Show "Paid" / "Pay at counter" next to numbers on the order display. */
  odsShowPayment: boolean
  kdsView: DisplayView
  odsView: DisplayView
}
export const DEFAULT_STATIONS: KdsStation[] = [
  { key: 'kitchen', name: 'Kitchen', color: '#dc2626' },
  { key: 'bar', name: 'Bar / drinks', color: '#0891b2' },
  { key: 'grill', name: 'Grill', color: '#ea580c' },
  { key: 'dessert', name: 'Dessert', color: '#db2777' },
]
export const KDS_DEFAULTS: KdsSettings = {
  colorBy: 'type',
  itemFlow: 'start_done',
  types: { dine_in: '#2563eb', takeaway: '#f97316', delivery: '#9333ea' },
  channels: { POS: '#475569', QR: '#059669', KIOSK: '#ca8a04', MOBILE: '#0891b2' },
  stations: DEFAULT_STATIONS,
  showPayment: true,
  odsShowPayment: false,
  kdsView: { layout: 'grid', grid: 'standard' },
  odsView: { layout: 'grid', grid: 'standard' },
}

/** Settings as stored, with anything missing filled from the defaults. */
export function kdsSettings(kds: Partial<KdsSettings> | null | undefined): KdsSettings {
  return {
    ...KDS_DEFAULTS,
    ...kds,
    types: { ...KDS_DEFAULTS.types, ...kds?.types },
    channels: { ...KDS_DEFAULTS.channels, ...kds?.channels },
    stations: kds?.stations?.length ? kds.stations : DEFAULT_STATIONS,
    kdsView: { ...KDS_DEFAULTS.kdsView, ...kds?.kdsView },
    odsView: { ...KDS_DEFAULTS.odsView, ...kds?.odsView },
  }
}

/** A station by key; a dish whose station was removed still shows, in grey, under its old key. */
export function kdsStation(kds: Partial<KdsSettings> | null | undefined, key: string | null | undefined): KdsStation {
  const k = key || 'kitchen'
  return kdsSettings(kds).stations.find((s) => s.key === k) ?? { key: k, name: k.charAt(0).toUpperCase() + k.slice(1), color: '#64748b' }
}

/** Ticket band colour, or null when colouring is off (in station mode the band is split per station instead). */
export function kdsColor(kds: Partial<KdsSettings> | null | undefined, order: { type: string; channel: string }): string | null {
  const k = kdsSettings(kds)
  if (k.colorBy === 'off' || k.colorBy === 'station') return null
  if (k.colorBy === 'channel') return k.channels[order.channel as Channel] ?? null
  return k.types[order.type as OrderType] ?? null
}

/** Station key from a display name: "Bar / drinks" → "bar-drinks". */
export const stationKey = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'station'

/** Black or white text, whichever reads better on the given hex background. */
export function textOn(hex: string): '#000000' | '#ffffff' {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!m) return '#ffffff'
  const [r, g, b] = m.slice(1).map((x) => {
    const c = parseInt(x, 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return lum > 0.4 ? '#000000' : '#ffffff'
}
