import { subscribe } from '../../../core'
import { getMerchantSettings } from '../../orders/orders.api'
import { printInvoice, printKitchen } from '../lib/print-jobs'

/** Automatic printing for network printers: kitchen tickets when orders are accepted, receipts when bills are paid. Returns a stop function. */
export function startAutoPrint() {
  return subscribe(async (event) => {
    const mid = event.data?.merchantId
    if (!mid) return
    try {
      if (event.type === 'order.accepted' || (event.type === 'order.created' && event.data.order?.status === 'accepted')) {
        const settings = await getMerchantSettings(mid)
        if (settings.printer.kitchenMode === 'network') await printKitchen(mid, event.data.order.id)
      } else if (event.type === 'invoice.created') {
        const settings = await getMerchantSettings(mid)
        if (settings.printer.mode === 'network' && settings.printer.autoPrint) await printInvoice(mid, event.data.invoiceId)
      }
    } catch (err) {
      console.error('[print] auto print', (err as Error).message)
    }
  }, (type) => ['order.accepted', 'order.created', 'invoice.created'].includes(type))
}
