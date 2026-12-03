'use client'

import { useState } from 'react'
import { Button, Field, Input, Modal, Toggle, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { useAdmin } from '../../session'
import { ordersEndpoints } from '@/services/endpoints'
import type { Table } from '../tables.types'

export function TableModal({ table, areas, onClose, onSaved }: { table: Partial<Table>; areas: string[]; onClose: () => void; onSaved: () => void }) {
  const { token } = useAdmin()
  const { toast } = useUI()
  const [f, setF] = useState({ name: table.name ?? '', area: table.area ?? 'Main', seats: table.seats ?? 4, rfidUid: table.rfidUid ?? '', isActive: table.isActive ?? true })
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      await api(table.id ? ordersEndpoints.table(table.id) : ordersEndpoints.tables, { method: table.id ? 'PUT' : 'POST', body: { ...f, seats: Number(f.seats), rfidUid: f.rfidUid || null }, token })
      onSaved()
    } catch (e) {
      toast((e as Error).message, 'error')
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={table.id ? `Edit ${table.name}` : 'New table'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save} disabled={!f.name.trim()}>Save</Button></>}>
      <div className="grid gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Table name"><Input value={f.name} autoFocus onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="T11" /></Field>
          <Field label="Seats"><Input type="number" min={1} value={f.seats} onChange={(e) => setF({ ...f, seats: Number(e.target.value) })} /></Field>
        </div>
        <Field label="Area"><Input list="areas" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} /><datalist id="areas">{areas.map((a) => <option key={a} value={a} />)}</datalist></Field>
        <Field label="RFID card (optional)" hint="Tap the card on the reader with this field selected. Staff can then open this table by tapping the card on the POS."><Input value={f.rfidUid} onChange={(e) => setF({ ...f, rfidUid: e.target.value })} /></Field>
        <Toggle checked={f.isActive} onChange={(v) => setF({ ...f, isActive: v })} label="Table in use" />
      </div>
    </Modal>
  )
}
