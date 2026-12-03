'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CHANNEL_LABELS, type Channel } from '@rp/shared/features'
import { useUI } from '@/components/ui'
import { beep } from '@/lib/sound'
import { api, setToken } from '@/services/api'
import { desktop } from '@/services/desktop'
import { catalogEndpoints, identityEndpoints, ordersEndpoints } from '@/services/endpoints'
import { localPrinterMode, type PrinterMode } from '@/services/printing'
import { connect, type RealtimeEvent } from '@/services/realtime'
import type { TableRow } from '../components/tables-modal'
import type { Boot, Menu, TableCall } from '../pos.types'

type Options = { token: string; deviceType: string; deviceId?: string; onLock: () => void }

/**
 * What the register shows: open bills, waiting orders and settings (bootstrap), the menu, tables, who is signed in,
 * connection status and waiter calls. Listens to live events and reloads; a customer display can ask for the cart.
 */
export function useRegisterData({ token, deviceType, deviceId, onLock }: Options) {
  const { toast } = useUI()
  const [boot, setBoot] = useState<Boot | null>(null)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [tables, setTables] = useState<TableRow[]>([])
  const [me, setMe] = useState<{ name: string; role: string } | null>(null)
  const [online, setOnline] = useState(true)
  const [calls, setCalls] = useState<TableCall[]>([])
  const [printerMode, setPrinterMode] = useState<PrinterMode>('browser')
  /** Running in the desktop app with a kitchen printer set up on this computer. */
  const [desktopKitchenPrinter, setDesktopKitchenPrinter] = useState(false)
  useEffect(() => { void desktop()?.info().then((i) => setDesktopKitchenPrinter(i.kitchenPrinter !== 'none')).catch(() => {}) }, [])
  const socketRef = useRef<ReturnType<typeof connect> | null>(null)
  /** Set by the customer display hook; called when a display asks for the current cart. */
  const displayRequest = useRef<() => void>(() => {})

  /** API call as this register (a mobile POS identifies itself so its orders count as Mobile POS). */
  const call = useCallback(<T,>(path: string, opts: { method?: string; body?: unknown } = {}) =>
    api<T>(path, { ...opts, token, headers: deviceType === 'MOBILE_POS' ? { 'x-device-type': 'MOBILE_POS' } : undefined }), [token, deviceType])

  const loadBoot = useCallback(async () => {
    try {
      const b = await call<Boot>(ordersEndpoints.posBootstrap)
      setBoot(b)
      setPrinterMode(localPrinterMode(b.settings.printer.mode as PrinterMode))
    } catch (e) {
      if ((e as { status?: number }).status === 401) onLock()
      else toast((e as Error).message, 'error')
    }
  }, [call, onLock, toast])
  const loadMenu = useCallback(() => call<Menu>(catalogEndpoints.sellingMenu('POS')).then(setMenu).catch((e) => toast(e.message, 'error')), [call, toast])
  const loadTables = useCallback(() => call<TableRow[]>(ordersEndpoints.tables).then(setTables).catch(() => {}), [call])
  const reloadAll = useCallback(() => { void loadBoot(); void loadMenu(); void loadTables() }, [loadBoot, loadMenu, loadTables])
  /** Bills and tables (after anything that changes them). */
  const refresh = useCallback(() => { void loadBoot(); void loadTables() }, [loadBoot, loadTables])

  useEffect(() => {
    reloadAll()
    call<{ user: { name: string; role: string } }>(identityEndpoints.me).then((r) => setMe(r.user)).catch(() => {})
  }, [reloadAll, call])

  // Live events: new QR / kiosk orders, waiter calls, menu and settings changes, bills and tables.
  const reloadSoon = useRef<number | null>(null)
  useEffect(() => {
    const socket = connect(token)
    socketRef.current = socket
    if (deviceId) socket.on('connect', () => socket.emit('display:join', { code: deviceId.slice(0, 8) }))
    socket.on('connect', () => setOnline(true))
    socket.on('disconnect', () => setOnline(false))
    socket.on('display:request', () => displayRequest.current())
    socket.on('event', (e: RealtimeEvent) => {
      if (e.type === 'order.created' && e.data.order?.status === 'pending') {
        beep(3)
        toast(`New ${CHANNEL_LABELS[e.data.order.channel as Channel]} order #${e.data.order.number}${e.data.order.tableName ? ` · ${e.data.order.tableName}` : ''}`, 'info')
      }
      if (e.type === 'table.call') {
        beep(1)
        setCalls((c) => [...c.filter((x) => !(x.tableName === e.data.tableName && x.reason === e.data.reason)).slice(-5), { id: `${Date.now()}-${Math.random()}`, tableName: e.data.tableName, reason: e.data.reason, at: e.data.at }])
      }
      if (e.type === 'menu.changed') void loadMenu()
      if (e.type === 'settings.changed') void loadBoot()
      if (e.type.startsWith('order.') || e.type === 'bill.changed' || e.type === 'invoice.created' || e.type === 'tables.changed' || e.type === 'shift.changed') {
        if (reloadSoon.current) window.clearTimeout(reloadSoon.current)
        reloadSoon.current = window.setTimeout(refresh, 150)
      }
      if (e.type === 'device.changed' && e.data.deviceId === deviceId && e.data.isActive === false) { setToken('device', null); setToken('staff', null) }
    })
    return () => { socket.disconnect() }
  }, [token, deviceId, loadBoot, loadMenu, refresh, toast])

  return {
    boot, menu, tables, me, online, calls, dismissCall: (id: string) => setCalls((x) => x.filter((y) => y.id !== id)),
    printerMode, setPrinterMode, desktopKitchenPrinter, socketRef, displayRequest, call, loadBoot, loadTables, refresh, reloadAll,
  }
}

export type RegisterData = ReturnType<typeof useRegisterData>
