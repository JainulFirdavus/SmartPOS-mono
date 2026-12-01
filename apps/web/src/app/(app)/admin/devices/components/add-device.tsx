'use client'

import { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import { DEVICE_TYPES, type DeviceType } from '@rp/shared/features'
import { Button, Field, Input, Modal, Select, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { useAdmin } from '../../session'
import { identityEndpoints } from '@/services/endpoints'
import type { Code } from '../devices.types'
import { ICON } from '../devices.config'

export function AddDevice({ outlets, has, onClose, onCreated }: { outlets: { id: string; name: string }[]; has: (f: any) => boolean; onClose: () => void; onCreated: (c: Code) => void }) {
  const { token } = useAdmin()
  const { toast } = useUI()
  const [type, setType] = useState<DeviceType>('POS')
  const [name, setName] = useState('Counter 1')
  const [outletId, setOutletId] = useState(outlets[0]?.id ?? '')
  const [busy, setBusy] = useState(false)
  useEffect(() => { setName({ POS: 'Counter 1', MOBILE_POS: 'Waiter phone', KIOSK: 'Kiosk 1', KDS: 'Kitchen', ODS: 'Pickup screen', DISPLAY: 'Customer display' }[type]) }, [type])
  const create = async () => {
    setBusy(true)
    try {
      onCreated(await api<Code>(identityEndpoints.pairingCodes, { body: { type, name, outletId }, token }))
    } catch (e) {
      toast((e as Error).message, 'error')
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} size="lg" title="Add a device" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={create} disabled={!has(DEVICE_TYPES.find((d) => d.type === type)!.feature)}>Get pairing code</Button></>}>
      <div className="grid gap-3 sm:grid-cols-3">
        {DEVICE_TYPES.map((d) => {
          const Icon = ICON[d.type]
          const locked = !has(d.feature)
          return (
            <button key={d.type} type="button" onClick={() => setType(d.type)} className={`relative rounded-2xl border-2 p-4 text-left transition ${type === d.type ? 'border-primary bg-primary-soft' : 'border-line hover:bg-surface-2'}`}>
              {locked && <Lock className="absolute right-3 top-3 size-4 text-faint" />}
              <Icon className="size-6 text-primary" />
              <div className="mt-2 text-sm font-bold">{d.label}</div>
              <div className="text-xs text-muted">{locked ? 'Upgrade to use' : d.path}</div>
            </button>
          )
        })}
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Outlet"><Select value={outletId} onChange={(e) => setOutletId(e.target.value)}>{outlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></Field>
      </div>
    </Modal>
  )
}
