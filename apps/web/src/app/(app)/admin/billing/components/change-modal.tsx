'use client'

import { useState } from 'react'
import { Button, Field, Modal, Textarea, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { billingEndpoints } from '@/services/endpoints'
import type { Addon, Plan } from '../billing.types'

export function ChangeModal({ plan, addon, cycle, trial, current, onClose, onDone, token }: { plan?: Plan; addon?: Addon; cycle: string; trial: boolean; current: any[]; onClose: () => void; onDone: (applied: boolean) => void; token: string }) {
  const { toast } = useUI()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      const addons = addon ? [...current.filter((a) => a.addonCode !== addon.code).map((a) => ({ code: a.addonCode, quantity: a.quantity })), { code: addon.code, quantity: (current.find((a) => a.addonCode === addon.code)?.quantity ?? 0) + 1 }] : undefined
      const r = await api<{ applied: boolean }>(billingEndpoints.changeMyPlan, { body: { planCode: plan?.code, cycle: plan ? cycle : undefined, addons, message: message || undefined }, token })
      onDone(r.applied)
    } catch (e) {
      toast((e as Error).message, 'error')
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} size="sm" title={plan ? `Switch to ${plan.name}` : `Add ${addon?.name}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}>{trial ? 'Switch now' : 'Send request'}</Button></>}>
      <p className="text-sm text-muted">{trial ? 'You are on a free trial, so this takes effect immediately and nothing is charged until the trial ends.' : 'We will confirm the change and send you the new amount. Your current features keep working meanwhile.'}</p>
      {!trial && <Field label="Message (optional)" className="mt-4"><Textarea value={message} onChange={(e) => setMessage(e.target.value)} /></Field>}
    </Modal>
  )
}
