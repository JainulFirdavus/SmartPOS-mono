'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { kitchenTicketBytes } from '@rp/shared/escpos'
import { kioskLayout, type KioskLayout } from '@rp/shared/features'
import { round2 } from '@rp/shared/money'
import { money as fmt } from '@/lib/format'
import { api } from '@/services/api'
import { catalogEndpoints, ordersEndpoints } from '@/services/endpoints'
import { localPrinterMode, sendBytes, sendsBytes } from '@/services/printing'
import { useRealtime } from '@/services/realtime'
import { DEFAULT_QUICK_NOTES, IDLE_MS } from './kiosk.constants'
import type { KioskDish, Line, Menu, PlacedOrder, Promo, Step } from './kiosk.types'
import { lineKey } from './kiosk.utils'

export type OrderType = 'dine_in' | 'takeaway'

/**
 * Kiosk state and actions: the menu and settings, which screen is showing, the cart, idle reset,
 * the welcome-screen offer slideshow, placing the order, and the admin preview mode.
 */
export function useKiosk(token: string) {
  const [menu, setMenu] = useState<Menu | null>(null)
  const [settings, setSettings] = useState<Record<string, any> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [step, setStep] = useState<Step>('attract')
  const [type, setType] = useState<OrderType>('takeaway')
  const [cat, setCat] = useState<string | null>(null)
  const [lines, setLines] = useState<Line[]>([])
  const [item, setItem] = useState<KioskDish | null>(null)
  const [name, setName] = useState('')
  const [orderNote, setOrderNote] = useState('')
  const [editNote, setEditNote] = useState<Line | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<PlacedOrder | null>(null)
  const [slide, setSlide] = useState(0)
  const [offer, setOffer] = useState<Promo | null>(null)
  const idle = useRef<number | null>(null)
  // Restaurant portal → Settings → Kiosk screen shows this page in a preview frame (?preview) and sends unsaved changes.
  const [preview, setPreview] = useState(false)
  const [draft, setDraft] = useState<Partial<KioskLayout> | null>(null)
  const layout = kioskLayout(draft ?? settings?.kioskLayout)

  const load = useCallback(async () => {
    try {
      const [m, s] = await Promise.all([api<Menu>(catalogEndpoints.sellingMenu('KIOSK'), { token }), api(ordersEndpoints.settings, { token })])
      setMenu(m)
      setSettings(s)
      setCat((c) => c ?? m.categories[0]?.id ?? null)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [token])
  useEffect(() => { void load() }, [load])
  useRealtime(token, (e) => { if (e.type === 'menu.changed' || e.type === 'settings.changed') void load() })

  // Preview mode: the admin settings page drives which screen shows and sends layout drafts.
  useEffect(() => { setPreview(new URLSearchParams(window.location.search).has('preview')) }, [])
  useEffect(() => {
    if (!preview) return
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || !e.data || typeof e.data !== 'object') return
      if (e.data.type === 'rp:kiosk-layout') setDraft(e.data.layout)
      if (e.data.type === 'rp:kiosk-show' && menu) {
        const first = menu.categories.flatMap((c) => c.items).find((i) => i.isAvailable)
        setItem(null); setEditNote(null); setOffer(null)
        if (e.data.screen === 'attract') setStep('attract')
        if (e.data.screen === 'menu' || e.data.screen === 'dish') setStep('menu')
        if (e.data.screen === 'dish' && first) setItem(first)
        if (e.data.screen === 'review') {
          if (first) setLines((x) => (x.length ? x : [{ key: `${first.id}||`, itemId: first.id, name: first.name, unit: Number(first.price), qty: 2, modifierIds: [], modifierNames: [], note: 'Less spicy', emoji: first.emoji, imageUrl: first.imageUrl }]))
          setStep('review')
        }
      }
    }
    window.addEventListener('message', onMsg)
    window.parent?.postMessage({ type: 'rp:kiosk-ready' }, window.location.origin)
    return () => window.removeEventListener('message', onMsg)
  }, [preview, menu])

  // Back to the welcome screen after 90 s without a touch (20 s on the "done" screen).
  const reset = useCallback(() => {
    setStep('attract')
    setLines([])
    setName('')
    setOrderNote('')
    setEditNote(null)
    setItem(null)
    setDone(null)
    setCat(menu?.categories[0]?.id ?? null)
  }, [menu])
  const poke = useCallback(() => {
    if (idle.current) clearTimeout(idle.current)
    idle.current = window.setTimeout(reset, step === 'done' ? 20_000 : IDLE_MS)
  }, [reset, step])
  useEffect(() => {
    if (step === 'attract') return
    poke()
    window.addEventListener('pointerdown', poke)
    return () => { window.removeEventListener('pointerdown', poke); if (idle.current) clearTimeout(idle.current) }
  }, [step, poke])

  const promos: Promo[] = menu?.promotions ?? []
  useEffect(() => {
    if (promos.length < 2 || step !== 'attract') return
    const t = setInterval(() => setSlide((n) => (n + 1) % promos.length), 5000)
    return () => clearInterval(t)
  }, [promos.length, step])

  const money = (n: number) => fmt(n, menu?.restaurant.currency ?? 'MYR')
  const total = round2(lines.reduce((s, l) => s + l.unit * l.qty, 0))
  const count = lines.reduce((s, l) => s + l.qty, 0)
  const quickNotes: string[] = settings?.kioskQuickNotes ?? DEFAULT_QUICK_NOTES

  const start = (t?: OrderType) => {
    if (t) setType(t)
    setStep('menu')
  }
  const add = (l: Omit<Line, 'key'>) => {
    const key = lineKey(l)
    setLines((x) => (x.some((y) => y.key === key) ? x.map((y) => (y.key === key ? { ...y, qty: y.qty + l.qty } : y)) : [...x, { ...l, key }]))
    setItem(null)
  }
  /** +1 / -1 on a cart line; a line at 0 is removed. */
  const changeQty = (line: Line, delta: number) => setLines((x) => x.map((y) => (y.key === line.key ? { ...y, qty: y.qty + delta } : y)).filter((y) => y.qty > 0))
  /** Changes a cart line's instructions; merges it into an identical line if one exists. */
  const setLineNote = (line: Line, note: string) => {
    setLines((x) => {
      const key = lineKey({ ...line, note })
      const rest = x.filter((y) => y.key !== line.key)
      const same = rest.find((y) => y.key === key)
      if (same) return rest.map((y) => (y.key === key ? { ...y, qty: y.qty + line.qty } : y))
      return x.map((y) => (y.key === line.key ? { ...y, note, key } : y))
    })
    setEditNote(null)
  }
  const flashError = (message: string, ms: number) => {
    setError(message)
    setTimeout(() => setError(null), ms)
  }

  async function place() {
    if (preview) return flashError('Preview only — orders from the admin preview are not sent to the kitchen.', 4000)
    setBusy(true)
    try {
      const r = await api<{ number: string; status: string; total: number; trackingToken: string }>(ordersEndpoints.kiosk, { body: { type, customerName: name.trim() || undefined, note: orderNote.trim() || undefined, lines: lines.map((l) => ({ itemId: l.itemId, qty: l.qty, modifierIds: l.modifierIds, note: l.note.trim() || undefined })) }, token })
      setDone({ number: r.number, status: r.status, total })
      setStep('done')
      // Print the queue slip on a Bluetooth / USB printer or the desktop app's printer, if this kiosk has one.
      const mode = localPrinterMode('browser')
      if (sendsBytes(mode) && settings) {
        const slip = kitchenTicketBytes({ number: r.number, channel: 'KIOSK', orderType: type, createdAt: new Date(), customerName: name || null, note: orderNote.trim() || null, items: lines.map((l) => ({ name: l.name, qty: l.qty, modifiers: l.modifierNames, note: l.note.trim() || null })) }, settings.printer.width)
        void sendBytes(mode, slip).catch(() => {})
      }
    } catch (e) {
      flashError((e as Error).message, 5000)
    } finally {
      setBusy(false)
    }
  }

  return {
    menu, settings, error, layout, step, setStep, type, start, reset,
    cat, setCat, current: menu?.categories.find((c) => c.id === cat),
    promos, slide, offer, setOffer,
    lines, count, total, money, quickNotes, add, changeQty,
    item, setItem, editNote, setEditNote, setLineNote,
    name, setName, orderNote, setOrderNote, busy, place, done,
  }
}

export type KioskState = ReturnType<typeof useKiosk>
