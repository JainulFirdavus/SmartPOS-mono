'use client'

import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { Badge, Button, Modal } from '@/components/ui'
import type { Code } from '../devices.types'

export function CodeModal({ code, onClose }: { code: Code; onClose: () => void }) {
  const [origin, setOrigin] = useState('')
  const [left, setLeft] = useState(0)
  useEffect(() => {
    setOrigin(window.location.origin)
    const tick = () => setLeft(Math.max(0, Math.floor((new Date(code.expiresAt).getTime() - Date.now()) / 1000)))
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [code.expiresAt])
  return (
    <Modal open onClose={onClose} title={`Pair “${code.name}”`} size="sm" footer={<Button onClick={onClose}>Done</Button>}>
      <ol className="grid gap-2 text-sm text-muted">
        <li>1. On the device, open <b className="text-ink">{origin}/pair</b></li>
        <li>2. Type this code:</li>
      </ol>
      <div className="my-4 rounded-3xl bg-surface-2 py-6 text-center font-display text-5xl font-extrabold tracking-[.25em]">{code.code}</div>
      <div className="flex items-center justify-center gap-2 text-sm text-muted"><Clock className="size-4" />{left > 0 ? `Expires in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : <Badge tone="danger">Expired — create a new one</Badge>}</div>
    </Modal>
  )
}
