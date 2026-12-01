'use client'

import { useState } from 'react'
import { Button, Field, Input, Modal, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { useSuper } from '../../session'
import { superBillingEndpoints } from '@/services/endpoints'

export function NewPlanModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { token } = useSuper()
  const { toast } = useUI()
  const [f, setF] = useState({ code: '', name: '', monthlyPrice: 0, yearlyPrice: 0 })
  const save = async () => {
    try {
      await api(superBillingEndpoints.plans, { token, body: { ...f, monthlyPrice: Number(f.monthlyPrice), yearlyPrice: Number(f.yearlyPrice), tagline: '', currency: 'MYR', features: ['pos', 'menu', 'tables', 'invoices', 'offline_payments', 'preset_reports', 'qr_menu_view'], limits: { pos_terminals: 1, kiosks: 0, kds_screens: 0, outlets: 1, staff: 5 }, highlight: false, isPublic: false, sortOrder: 10 } })
      toast('Plan created — set its features in the table')
      onSaved()
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }
  return (
    <Modal open onClose={onClose} size="sm" title="New plan" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Create</Button></>}>
      <div className="grid gap-4">
        <Field label="Code" hint="lowercase, e.g. enterprise"><Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></Field>
        <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Monthly"><Input type="number" value={f.monthlyPrice} onChange={(e) => setF({ ...f, monthlyPrice: Number(e.target.value) })} /></Field><Field label="Yearly"><Input type="number" value={f.yearlyPrice} onChange={(e) => setF({ ...f, yearlyPrice: Number(e.target.value) })} /></Field></div>
      </div>
    </Modal>
  )
}
