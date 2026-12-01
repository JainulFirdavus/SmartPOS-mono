'use client'

import { useState } from 'react'
import { Button, Input, Modal, Segmented } from '@/components/ui'

export function DiscountModal({ value, subtotal, money, onClose, onApply }: { value: { type: 'percent' | 'amount'; value: number }; subtotal: number; money: (n: number) => string; onClose: () => void; onApply: (v: { type: 'percent' | 'amount'; value: number }) => void }) {
  const [type, setType] = useState(value.type)
  const [v, setV] = useState(value.value ? String(value.value) : '')
  const amount = type === 'percent' ? (subtotal * (Number(v) || 0)) / 100 : Number(v) || 0
  return (
    <Modal open onClose={onClose} size="sm" title="Discount" footer={<><Button variant="ghost" className="mr-auto" onClick={() => onApply({ type: 'percent', value: 0 })}>Remove</Button><Button onClick={() => onApply({ type, value: Number(v) || 0 })}>Apply {money(Math.min(amount, subtotal))}</Button></>}>
      <div className="grid gap-4">
        <Segmented value={type} onChange={setType} options={[{ value: 'percent', label: '%' }, { value: 'amount', label: 'Amount' }]} />
        <div className="flex flex-wrap gap-2">{(type === 'percent' ? [5, 10, 15, 20, 50] : [1, 2, 5, 10]).map((n) => <Button key={n} variant="secondary" size="sm" onClick={() => setV(String(n))}>{type === 'percent' ? `${n}%` : money(n)}</Button>)}</div>
        <Input type="number" min="0" step="0.01" value={v} onChange={(e) => setV(e.target.value)} autoFocus className="!h-14 text-center text-2xl font-bold" />
      </div>
    </Modal>
  )
}
