'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { KDS_DEFAULTS, kdsSettings, type KdsSettings } from '@rp/shared/features'
import { useUI } from '@/components/ui'
import { beep } from '@/lib/sound'
import { api } from '@/services/api'
import { ordersEndpoints } from '@/services/endpoints'
import { useRealtime } from '@/services/realtime'
import type { Item, Ticket } from './kds.types'

const read = (key: string) => {
  try { return localStorage.getItem(key) } catch { return null }
}
const write = (key: string, value: string) => {
  try { localStorage.setItem(key, value) } catch { /* storage blocked */ }
}

/**
 * Everything the kitchen board shows and does: tickets for the chosen station, kitchen display settings,
 * a 1-second clock, sound, the "All day" panel, and the ticket / item actions. Reloads on live events.
 */
export function useKitchenBoard(token: string) {
  const { toast } = useUI()
  const [tickets, setTickets] = useState<Ticket[] | null>(null)
  const [station, setStation] = useState('all')
  const [sound, setSound] = useState(true)
  const [kds, setKds] = useState<KdsSettings>(KDS_DEFAULTS)
  const [now, setNow] = useState(() => Date.now())
  // "All day" totals panel: on by default on wide screens, remembered per screen.
  const [totals, setTotals] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)

  useEffect(() => {
    const saved = read('rp.kds.totals')
    setTotals(saved ? saved === '1' : window.innerWidth >= 1024)
    setStation(read('rp.kds.station') ?? 'all')
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const loadSettings = useCallback(() => api<{ kds?: KdsSettings }>(ordersEndpoints.settings, { token }).then((s) => setKds(kdsSettings(s.kds))).catch(() => {}), [token])
  useEffect(() => { void loadSettings() }, [loadSettings])
  const load = useCallback(() => api<Ticket[]>(ordersEndpoints.kds(station), { token }).then(setTickets).catch((e) => toast(e.message, 'error')), [token, station, toast])
  useEffect(() => { void load() }, [load])

  // A station that was removed in settings falls back to "All".
  useEffect(() => { if (station !== 'all' && !kds.stations.some((s) => s.key === station)) setStation('all') }, [kds.stations, station])

  // A batch tap sends one event per ticket; reload once for the whole burst.
  const reloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reloadSoon = useCallback(() => {
    if (reloadTimer.current) clearTimeout(reloadTimer.current)
    reloadTimer.current = setTimeout(() => void load(), 150)
  }, [load])
  useRealtime(token, (e) => {
    if (e.type === 'settings.changed') { if (e.data?.settings?.kds) setKds(kdsSettings(e.data.settings.kds)); else void loadSettings() }
    if (e.type === 'bill.changed' || e.type === 'invoice.created' || e.type === 'invoice.voided') reloadSoon()
    if (e.type.startsWith('order.')) {
      if (sound && (e.type === 'order.accepted' || (e.type === 'order.created' && e.data.order?.status === 'accepted'))) beep(2)
      reloadSoon()
    }
  })

  /** POST to a kitchen endpoint, then reload. */
  const act = async (path: string, body: unknown) => {
    try {
      await api(path, { body, token })
      void load()
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }
  const batch = async (ids: string[], action: 'start' | 'done') => {
    try {
      const r = await api<{ count: number; skipped: number }>(ordersEndpoints.kitchenBatch, { body: { ids, action }, token })
      if (r.skipped) toast(`${r.skipped} already changed on another screen`, 'info')
      void load()
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }
  /** start_done: waiting → cooking → done (tap a done item to cook it again). done_only: waiting ⇄ done. */
  const tapItem = (i: Item) => {
    const action = kds.itemFlow === 'done_only' ? (i.kdsDone ? 'reset' : 'done') : i.kdsDone ? 'start' : i.kdsStartedAt ? 'done' : 'start'
    void act(ordersEndpoints.kitchenItem(i.id), { action })
  }
  const startTicket = (t: Ticket) => void act(ordersEndpoints.orderAction(t.id, 'kds-start'), { station })
  const setTicketStatus = (t: Ticket, status: 'ready' | 'preparing') => void act(ordersEndpoints.orderAction(t.id, 'status'), { status })

  const pickStation = (s: string) => {
    setStation(s)
    write('rp.kds.station', s)
  }
  const toggleTotals = () => setTotals((v) => {
    write('rp.kds.totals', v ? '0' : '1')
    return !v
  })

  return {
    tickets, kds, now, station, pickStation, sound, toggleSound: () => setSound((s) => !s), totals, toggleTotals, picked, setPicked,
    tapItem, startTicket, setTicketStatus, batch,
  }
}
