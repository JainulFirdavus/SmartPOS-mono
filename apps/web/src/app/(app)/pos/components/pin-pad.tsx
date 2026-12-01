'use client'

import { useCallback, useEffect, useState } from 'react'
import { Delete, Lock } from 'lucide-react'
import { ThemeRoot } from '@/components/theme'
import { api, setToken } from '@/services/api'
import { BRAND } from '@/config/brand'
import { cx } from '@/lib/format'
import { identityEndpoints } from '@/services/endpoints'

export function PinPad({ deviceToken, deviceName, merchant, error: outerError }: { deviceToken: string; deviceName: string; merchant: string; error: string | null }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(outerError)
  const [busy, setBusy] = useState(false)
  const [shake, setShake] = useState(false)
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    setNow(new Date())
    const t = setInterval(() => setNow(new Date()), 15000)
    return () => clearInterval(t)
  }, [])

  const submit = useCallback(async (value: string) => {
    setBusy(true)
    setError(null)
    try {
      const r = await api<{ token: string }>(identityEndpoints.pinLogin, { body: { pin: value }, token: deviceToken })
      setToken('staff', r.token)
    } catch (e) {
      setError((e as Error).message)
      setShake(true)
      setTimeout(() => setShake(false), 400)
      setPin('')
      if ((e as { status?: number }).status === 401 && /paired|removed/i.test((e as Error).message)) { setToken('device', null) }
    } finally {
      setBusy(false)
    }
  }, [deviceToken])

  const press = (k: string) => {
    if (busy) return
    if (k === 'del') return setPin((p) => p.slice(0, -1))
    if (k === 'ok') return pin.length >= 4 && void submit(pin)
    const next = (pin + k).slice(0, 6)
    setPin(next)
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') press('del')
      else if (e.key === 'Enter') press('ok')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <ThemeRoot theme="pos" className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#1a1d24] to-[#0b0c0f] p-12 lg:flex">
        <div className="absolute -right-20 -top-20 size-80 rounded-full bg-primary/20 blur-3xl" />
        <div className="relative font-display text-xl font-extrabold">{BRAND.name} <span className="text-primary">POS</span></div>
        <div className="relative">
          <div className="font-display text-7xl font-extrabold tabular">{now?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
          <div className="mt-2 text-lg text-muted">{now?.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <div className="mt-10 text-sm text-muted">{merchant}<br />{deviceName}</div>
        </div>
      </div>
      <div className="grid place-items-center p-6">
        <div className="w-full max-w-xs">
          <div className="text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary"><Lock className="size-6" /></span>
            <h1 className="mt-4 font-display text-2xl font-extrabold">Enter your PIN</h1>
            <p className="mt-1 text-sm text-muted lg:hidden">{merchant} · {deviceName}</p>
          </div>
          <div className={cx('my-7 flex justify-center gap-3', shake && 'animate-[shake_.4s]')}>
            {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => <span key={i} className={cx('size-4 rounded-full border-2 transition', i < pin.length ? 'border-primary bg-primary' : 'border-line')} />)}
          </div>
          <div className="grid grid-cols-3 gap-3">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map((k) => (
              <button key={k} onClick={() => press(k)} disabled={busy} className={cx('no-select h-18 rounded-2xl font-display text-2xl font-bold transition active:scale-95', k === 'ok' ? 'bg-primary text-on-primary' : 'bg-surface-2 hover:bg-line')} style={{ height: 72 }}>
                {k === 'del' ? <Delete className="mx-auto size-6" /> : k === 'ok' ? 'Go' : k}
              </button>
            ))}
          </div>
          {error && <div className="mt-5 rounded-xl bg-danger-soft px-4 py-3 text-center text-sm font-semibold text-danger">{error}</div>}
          <p className="mt-6 text-center text-xs text-muted">Forgot your PIN? Ask a manager to reset it in Staff & roles.</p>
        </div>
      </div>
    </ThemeRoot>
  )
}
