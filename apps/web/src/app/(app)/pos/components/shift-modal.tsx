'use client'

import { useState } from 'react'
import { Button, Field, Input, Modal, Textarea } from '@/components/ui'
import { cx } from '@/lib/format'

/* ---------------- Shift ---------------- */

export function ShiftModal({ shift, money, onClose, onOpen, onCloseShift }: { shift: any; money: (n: number) => string; onClose: () => void; onOpen: (cash: number) => Promise<void>; onCloseShift: (counted: number, notes: string) => Promise<any> }) {
  const [cash, setCash] = useState('')
  const [notes, setNotes] = useState('')
  const [result, setResult] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  if (result) return (
    <Modal open onClose={onClose} size="sm" title="Shift closed" footer={<Button onClick={onClose}>Done</Button>}>
      <div className="grid gap-2 text-sm">
        {[['Opening float', result.openingCash], ['Cash sales', result.cashSales], ['Expected in drawer', result.expectedCash], ['Counted', result.countedCash], ['Card sales', result.cardSales], ['QR sales', result.qrSales]].map(([l, v]) => <div key={l as string} className="flex justify-between"><span className="text-muted">{l}</span><b>{money(Number(v))}</b></div>)}
        <div className={cx('mt-2 flex justify-between rounded-2xl p-3 font-bold', Math.abs(result.difference) < 0.01 ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}><span>Difference</span><span>{money(result.difference)}</span></div>
      </div>
    </Modal>
  )
  return (
    <Modal open onClose={onClose} size="sm" title={shift ? 'Close shift' : 'Open shift'} subtitle={shift ? `Opened by ${shift.openedBy} with ${money(shift.openingCash)}` : 'Count the cash float in the drawer'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={cash === ''} onClick={async () => { setBusy(true); try { if (shift) setResult(await onCloseShift(Number(cash), notes)); else { await onOpen(Number(cash)); onClose() } } finally { setBusy(false) } }}>{shift ? 'Close shift' : 'Open shift'}</Button></>}>
      <div className="grid gap-4">
        <Field label={shift ? 'Cash counted in drawer' : 'Opening cash'}><Input type="number" step="0.01" min="0" autoFocus value={cash} onChange={(e) => setCash(e.target.value)} className="!h-14 text-center text-2xl font-bold" /></Field>
        {shift && <Field label="Notes"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>}
      </div>
    </Modal>
  )
}
