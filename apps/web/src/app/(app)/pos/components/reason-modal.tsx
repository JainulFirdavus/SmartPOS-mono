'use client'

import { useState } from 'react'
import { Button, Field, Input, Modal } from '@/components/ui'

export function ReasonModal({ title, label = 'Reason', confirmLabel, danger, onClose, onConfirm }: { title: string; label?: string; confirmLabel: string; danger?: boolean; onClose: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState('')
  return (
    <Modal open onClose={onClose} size="sm" title={title} footer={<><Button variant="secondary" onClick={onClose}>Back</Button><Button variant={danger ? 'danger' : 'primary'} onClick={() => onConfirm(reason)}>{confirmLabel}</Button></>}>
      <Field label={label}><Input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    </Modal>
  )
}
