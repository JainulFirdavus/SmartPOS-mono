'use client'

import { useState } from 'react'
import { Button, Field, Input, Modal, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { useAdmin } from '../../session'
import { ordersEndpoints } from '@/services/endpoints'

export function BulkModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { token } = useAdmin()
  const { toast } = useUI()
  const [f, setF] = useState({ prefix: 'T', from: 1, to: 10, area: 'Main', seats: 4 })
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      const r = await api<{ created: number }>(ordersEndpoints.bulkTables, { body: f, token })
      toast(`${r.created} tables created`)
      onSaved()
    } catch (e) {
      toast((e as Error).message, 'error')
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title="Add many tables" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Create {Math.max(0, f.to - f.from + 1)} tables</Button></>}>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Prefix"><Input value={f.prefix} onChange={(e) => setF({ ...f, prefix: e.target.value })} /></Field>
        <Field label="From"><Input type="number" min={1} value={f.from} onChange={(e) => setF({ ...f, from: Number(e.target.value) })} /></Field>
        <Field label="To"><Input type="number" min={1} value={f.to} onChange={(e) => setF({ ...f, to: Number(e.target.value) })} /></Field>
        <Field label="Area" className="col-span-2"><Input value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} /></Field>
        <Field label="Seats"><Input type="number" min={1} value={f.seats} onChange={(e) => setF({ ...f, seats: Number(e.target.value) })} /></Field>
      </div>
      <p className="mt-3 text-sm text-muted">Creates {f.prefix}{f.from} … {f.prefix}{f.to}.</p>
    </Modal>
  )
}
