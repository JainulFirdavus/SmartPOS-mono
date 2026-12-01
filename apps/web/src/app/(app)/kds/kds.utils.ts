'use client'

import type { Ticket } from './kds.types'

/** 75 → "1:15", 3725 → "1:02:05". */
export const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

export const since = (from: string | null | undefined, to: string | number | null | undefined = Date.now()) => (from ? (new Date(to ?? Date.now()).getTime() - new Date(from).getTime()) / 1000 : 0)

/** When the kitchen received the order: accepted, or created when it went straight to the kitchen. */
export const receivedAt = (t: Ticket) => t.acceptedAt ?? t.createdAt
