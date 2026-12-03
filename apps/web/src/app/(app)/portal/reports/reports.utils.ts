'use client'


export const COLORS = ['#f97316', '#0ea5e9', '#22c55e', '#a855f7', '#eab308', '#ef4444']

export type Preset = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'custom'

export function rangeFor(p: Preset, custom: { from: string; to: string }) {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date()
  if (p === 'yesterday') { start.setDate(start.getDate() - 1); end.setTime(start.getTime() + 864e5 - 1) }
  if (p === '7d') start.setDate(start.getDate() - 6)
  if (p === '30d') start.setDate(start.getDate() - 29)
  if (p === 'month') start.setDate(1)
  if (p === 'custom' && custom.from) return { from: new Date(`${custom.from}T00:00:00`), to: new Date(`${custom.to || custom.from}T23:59:59`) }
  return { from: start, to: end }
}
