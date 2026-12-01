'use client'

import { createContext, useCallback, useContext, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import { Button } from './button'
import { Modal } from './modal'

export /* ---------------- Toasts & confirm ---------------- */

type ToastItem = { id: number; kind: 'success' | 'error' | 'info' | 'warning'; text: string }

export type ConfirmOpts = { title: string; message?: ReactNode; confirmLabel?: string; danger?: boolean }

export const ToastCtx = createContext<{ toast: (text: string, kind?: ToastItem['kind']) => void; confirm: (o: ConfirmOpts) => Promise<boolean> }>({ toast: () => {}, confirm: async () => false })

export function UIProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const [ask, setAsk] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null)
  const seq = useRef(0)
  const toast = useCallback((text: string, kind: ToastItem['kind'] = 'success') => {
    const id = ++seq.current
    setItems((list) => [...list.slice(-3), { id, kind, text }])
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3500)
  }, [])
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setAsk({ ...o, resolve })), [])
  const icon = { success: <CheckCircle2 className="size-5 text-success" />, error: <XCircle className="size-5 text-danger" />, info: <Info className="size-5 text-info" />, warning: <AlertTriangle className="size-5 text-warning" /> }
  return (
    <ToastCtx.Provider value={{ toast, confirm }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3">
        {items.map((t) => (
          <div key={t.id} className="animate-pop pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-medium text-ink shadow-xl">
            {icon[t.kind]}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
      <Modal open={!!ask} onClose={() => { ask?.resolve(false); setAsk(null) }} title={ask?.title} size="sm" footer={<>
        <Button variant="secondary" onClick={() => { ask?.resolve(false); setAsk(null) }}>Cancel</Button>
        <Button variant={ask?.danger ? 'danger' : 'primary'} onClick={() => { ask?.resolve(true); setAsk(null) }}>{ask?.confirmLabel ?? 'Confirm'}</Button>
      </>}>
        <div className="text-sm text-muted">{ask?.message}</div>
      </Modal>
    </ToastCtx.Provider>
  )
}

export const useUI = () => useContext(ToastCtx)
