'use client'

import { useCallback, useRef, useState } from 'react'
import { CreditCard, Pencil, Trash2 } from 'lucide-react'
import { Badge, Button, Card, CardHeader, EmptyState, Field, IconButton, Input, Modal, Spinner, Table, Toggle, useUI } from '@/components/ui'
import { useData } from '@/hooks'
import { money } from '@/lib/format'
import { api } from '@/services/api'
import { ordersEndpoints } from '@/services/endpoints'
import { CategoryColor } from '../../menu/components/category-color'
import { useAdminEvents } from '../../session'
import type { RfidCard } from '../tables.types'

/** "Card 7" → "Card 8": the next label when registering a stack of cards one after another. */
function nextLabel(cards: RfidCard[]) {
  const nums = cards.map((c) => /^card\s*(\d+)$/i.exec(c.label)?.[1]).filter(Boolean).map(Number)
  return `Card ${(nums.length ? Math.max(...nums) : 0) + 1}`
}

/**
 * Restaurant portal → Tables → RFID cards. Each card handed to a guest holds one open bill:
 * tap it on the POS to add rounds, tap it again at the counter to pay. Readers that type the number (USB / Bluetooth HID) work as-is.
 */
export function RfidCards({ token, currency }: { token: string; currency: string }) {
  const { toast, confirm } = useUI()
  const { data, loading, reload } = useData<RfidCard[]>(ordersEndpoints.cards, token)
  useAdminEvents(['cards.changed', 'bill.changed', 'order.*'], useCallback(() => void reload(), [reload]))
  const [uid, setUid] = useState('')
  const [label, setLabel] = useState('')
  const [color, setColor] = useState('#f97316')
  const [busy, setBusy] = useState(false)
  const [edit, setEdit] = useState<RfidCard | null>(null)
  const uidBox = useRef<HTMLInputElement>(null)
  const cards = data ?? []

  const add = async () => {
    if (uid.trim().length < 4) return
    setBusy(true)
    try {
      const l = label.trim() || nextLabel(cards)
      await api(ordersEndpoints.cards, { body: { uid, label: l, color }, token })
      toast(`${l} registered`)
      setUid('')
      setLabel('')
      await reload()
      uidBox.current?.focus() // ready for the next card
    } catch (e) {
      toast((e as Error).message, 'error')
      setUid('')
      uidBox.current?.focus()
    } finally {
      setBusy(false)
    }
  }
  const save = async (c: RfidCard, patch: Partial<RfidCard>) => {
    try {
      await api(ordersEndpoints.card(c.id), { method: 'PUT', body: patch, token })
      await reload()
      return true
    } catch (e) {
      toast((e as Error).message, 'error')
      return false
    }
  }
  const remove = async (c: RfidCard) => {
    if (!(await confirm({ title: `Remove ${c.label}?`, message: 'The card stops working on the POS. You can register it again later.', danger: true, confirmLabel: 'Remove' }))) return
    try {
      await api(ordersEndpoints.card(c.id), { method: 'DELETE', token })
      await reload()
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <Card className="h-fit">
        <CardHeader title="Register a card" subtitle="Click the card number box, then tap the card on the reader." />
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void add() }}>
          <Field label="Card number" hint="The reader types it and presses Enter. You can also type the number printed on the card.">
            <Input ref={uidBox} autoFocus value={uid} onChange={(e) => setUid(e.target.value)} placeholder="Tap a card…" className="font-mono" autoComplete="off" />
          </Field>
          <Field label="Name on the POS" hint={`Leave empty for “${nextLabel(cards)}”. Use the number written on the card, so staff can find it.`}>
            <Input value={label} maxLength={30} onChange={(e) => setLabel(e.target.value)} placeholder={nextLabel(cards)} />
          </Field>
          <Field label="Colour"><CategoryColor value={color} onChange={setColor} /></Field>
          <Button type="submit" loading={busy} disabled={uid.trim().length < 4}>Register card</Button>
        </form>
        <div className="mt-5 grid gap-1.5 rounded-xl bg-surface-2 p-3 text-xs text-muted">
          <b className="text-ink">How it works on the POS</b>
          <span>1. Give the guest a card. Tap it on the POS reader and ring up the order.</span>
          <span>2. Later rounds: tap the same card, add items, send.</span>
          <span>3. At the counter: tap the card, press Pay. The card is free again.</span>
          <span>A card can instead be a table’s key: set it in the table’s edit popup.</span>
        </div>
      </Card>

      <Card padded={false}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="font-bold">Cards <span className="text-muted">({cards.length})</span></div>
          <div className="text-xs text-muted">{cards.filter((c) => c.billId).length} in use</div>
        </div>
        {loading && !data ? <Spinner /> : cards.length ? (
          <Table head={['Card', 'Number', 'Status', 'On', '']}>
            {cards.map((c) => (
              <tr key={c.id} className={c.isActive ? '' : 'opacity-60'}>
                <td><span className="inline-flex items-center gap-2 font-semibold"><span className="size-3 rounded-full" style={{ background: c.color }} />{c.label}</span></td>
                <td className="font-mono text-xs text-muted">{c.uid}</td>
                <td>{c.billId ? <Badge tone="warning" dot>Open bill · {money(c.billTotal, currency)}</Badge> : <Badge tone="success" dot>Free</Badge>}</td>
                <td><Toggle checked={c.isActive} onChange={(v) => void save(c, { isActive: v })} /></td>
                <td className="whitespace-nowrap text-right">
                  <IconButton label="Edit" onClick={() => setEdit(c)}><Pencil className="size-4" /></IconButton>
                  <IconButton label="Remove" className="hover:!text-danger" onClick={() => void remove(c)}><Trash2 className="size-4" /></IconButton>
                </td>
              </tr>
            ))}
          </Table>
        ) : <EmptyState icon={<CreditCard className="size-6" />} title="No cards yet">Register your RFID cards on the left, one after another.</EmptyState>}
      </Card>

      {edit && <EditCard card={edit} onClose={() => setEdit(null)} onSave={async (patch) => { if (await save(edit, patch)) setEdit(null) }} />}
    </div>
  )
}

function EditCard({ card, onClose, onSave }: { card: RfidCard; onClose: () => void; onSave: (patch: Partial<RfidCard>) => Promise<void> }) {
  const [f, setF] = useState({ label: card.label, uid: card.uid, color: card.color })
  const [busy, setBusy] = useState(false)
  return (
    <Modal open onClose={onClose} size="sm" title={`Edit ${card.label}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button loading={busy} disabled={!f.label.trim() || f.uid.trim().length < 4} onClick={async () => { setBusy(true); await onSave(f); setBusy(false) }}>Save</Button></>}>
      <div className="grid gap-4">
        <Field label="Name on the POS"><Input value={f.label} maxLength={30} onChange={(e) => setF({ ...f, label: e.target.value })} /></Field>
        <Field label="Card number" hint="To replace a lost card: click here and tap the new card."><Input value={f.uid} className="font-mono" onChange={(e) => setF({ ...f, uid: e.target.value })} /></Field>
        <Field label="Colour"><CategoryColor value={f.color} onChange={(color) => setF({ ...f, color })} /></Field>
      </div>
    </Modal>
  )
}
