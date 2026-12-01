'use client'

import { useState } from 'react'
import { Button, Field, Input, Modal } from '@/components/ui'

/* ---------------- Custom item & discount ---------------- */

export function CustomItemModal({ onClose, onAdd }: { onClose: () => void; onAdd: (name: string, price: number) => void }) {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  return (
    <Modal open onClose={onClose} size="sm" title="Custom item" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!name.trim() || !(Number(price) > 0)} onClick={() => onAdd(name.trim(), Number(price))}>Add</Button></>}>
      <div className="grid gap-4"><Field label="Name"><Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Open food / misc" /></Field><Field label="Price"><Input type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} /></Field></div>
    </Modal>
  )
}
