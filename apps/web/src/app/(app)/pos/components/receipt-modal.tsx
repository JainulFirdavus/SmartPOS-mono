'use client'

import { useEffect } from 'react'
import { Check, Printer } from 'lucide-react'
import { Button, Modal } from '@/components/ui'
import { Receipt, type InvoiceView, type StoreView } from '@/components/receipt'

/* ---------------- Receipt after payment ---------------- */

export function ReceiptModal({ invoice, store, onClose, onPrint, printLabel }: { invoice: InvoiceView; store: StoreView; onClose: () => void; onPrint: () => void; printLabel: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Enter' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <Modal open onClose={onClose} size="md" title={<span className="flex items-center gap-2 text-success"><Check className="size-6" />Paid · {invoice.number}</span>} footer={<><Button variant="secondary" icon={<Printer className="size-4" />} onClick={onPrint}>{printLabel}</Button><Button size="lg" onClick={onClose}>New order</Button></>}>
      {invoice.change > 0 && <div className="mb-4 rounded-2xl bg-success-soft p-4 text-center"><div className="text-sm font-semibold text-success">Change due</div><div className="font-display text-4xl font-extrabold text-success">{new Intl.NumberFormat('en', { style: 'currency', currency: store.currency || 'MYR' }).format(invoice.change)}</div></div>}
      <div className="-mx-6 -mb-5 bg-stone-100 px-6 py-5"><Receipt invoice={invoice} store={store} /></div>
    </Modal>
  )
}
