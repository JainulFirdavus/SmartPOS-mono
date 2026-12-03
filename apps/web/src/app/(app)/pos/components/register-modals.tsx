'use client'

import type { PaymentMethod } from '@rp/shared/money'
import { useUI } from '@/components/ui'
import { ordersEndpoints } from '@/services/endpoints'
import type { RegisterData } from '../hooks/use-register-data'
import type { Payment, RegisterOrder } from '../hooks/use-register-order'
import type { Menu } from '../pos.types'
import { BillsModal, PickBillModal } from './bills-modal'
import { CustomItemModal } from './custom-item-modal'
import { DiscountModal } from './discount-modal'
import { IncomingModal } from './incoming-modal'
import { ModifierModal } from './modifier-modal'
import { PaymentModal } from './payment-modal'
import { ReasonModal } from './reason-modal'
import { ReceiptModal } from './receipt-modal'
import { RegisterMenuModal } from './register-menu-modal'
import { ShiftModal } from './shift-modal'
import { SplitModal } from './split-modal'
import { TablesModal } from './tables-modal'

type Props = {
  data: RegisterData
  o: RegisterOrder
  menu: Menu
  deviceId?: string
  canLock: boolean
  onLock: () => void
  onPay: (p: Payment) => Promise<void>
  onPromptPayment: (method: PaymentMethod | null, amount: number) => void
}

/** Every popup of the register, opened by `o.modal` (plus the options popup and the receipt). */
export function RegisterModals({ data, o, menu, deviceId, canLock, onLock, onPay, onPromptPayment }: Props) {
  const { toast } = useUI()
  const { boot, tables, call } = data
  const { modal, setModal, bill, money, settings } = o
  if (!boot || !settings) return null
  const close = () => setModal(null)
  return (
    <>
      {o.modItem && <ModifierModal item={o.modItem} groups={menu.modifierGroups.filter((g) => o.modItem!.modifierGroupIds.includes(g.id))} money={money} onClose={() => o.setModItem(null)} onAdd={(l) => { o.pushLine(l); o.setModItem(null) }} />}
      {o.receipt && <ReceiptModal invoice={o.receipt.invoice} store={o.receipt.store} printLabel={data.printerMode === 'browser' ? 'Print' : `Print (${data.printerMode})`} onClose={() => o.setReceipt(null)} onPrint={o.reprint} />}

      {modal === 'custom' && <CustomItemModal presets={settings.customPresets} money={money} onClose={close} onAdd={(name, price) => { o.addCustom(name, price); close() }} />}
      {modal === 'discount' && <DiscountModal value={o.discount} subtotal={o.subtotal} money={money} onClose={close} onApply={(v) => { o.setDiscount(v); close() }} />}
      {modal === 'tables' && <TablesModal tables={tables} money={money} currentBillId={bill?.id ?? null} onClose={close} onPick={(t) => void o.pickTable(t)} />}
      {modal === 'pay' && <PaymentModal subtotal={bill ? bill.subtotal : o.cartSubtotal} discount={o.discountAmount} settings={settings} money={money} crm={o.crm} onClose={close} onPay={onPay} onCustomerPrompt={onPromptPayment} />}
      {modal === 'incoming' && <IncomingModal orders={boot.pendingOrders} money={money} onClose={close} onAccept={o.accept} onReject={o.reject} />}
      {modal === 'bills' && <BillsModal bills={boot.bills} current={bill} money={money} onClose={close} onOpen={o.openBill} onAction={(a) => setModal(a)} />}
      {modal === 'merge' && bill && <PickBillModal title={`Merge another bill into ${bill.label}`} bills={boot.bills.filter((b) => b.id !== bill.id)} money={money} onClose={close} onPick={o.mergeInto} />}
      {modal === 'move' && bill && <TablesModal tables={tables.filter((t) => !t.billId)} money={money} currentBillId={null} onClose={close} onPick={o.moveTo} />}
      {modal === 'split' && bill && <SplitModal bill={bill} money={money} onClose={close} onSplit={o.split} />}
      {modal === 'cancel' && bill && <ReasonModal title={`Cancel ${bill.label}?`} confirmLabel="Cancel bill" danger onClose={close} onConfirm={o.cancelBill} />}
      {modal === 'shift' && (
        <ShiftModal shift={boot.shift} money={money} onClose={() => { close(); void data.loadBoot() }}
          onOpen={async (cash) => { await call(ordersEndpoints.openShift, { body: { openingCash: cash } }); toast('Shift opened') }}
          onCloseShift={async (counted, notes) => call(ordersEndpoints.closeShift(boot.shift.id), { body: { countedCash: counted, notes } })} />
      )}
      {modal === 'menu' && <RegisterMenuModal data={data} deviceId={deviceId} canLock={canLock} onShift={() => setModal('shift')} onLock={onLock} onClose={close} />}
    </>
  )
}
