'use client'

import { Bluetooth, Keyboard, Monitor, Printer, ReceiptText, RefreshCw, Settings, UserRound, Vault } from 'lucide-react'
import { Button, Modal, Segmented, useUI } from '@/components/ui'
import { ordersEndpoints } from '@/services/endpoints'
import { desktop } from '@/services/desktop'
import { connectBluetooth, connectUsb, openCashDrawer, setLocalPrinterMode, type PrinterMode } from '@/services/printing'
import { hasTouch, keyboardOn, useKeyboardPref, type KeyboardPref } from '../hooks/use-keyboard-pref'
import type { RegisterData } from '../hooks/use-register-data'

type Props = { data: RegisterData; deviceId?: string; canLock: boolean; onShift: () => void; onLock: () => void; onClose: () => void }

/** Register menu: shift and cash count, open the drawer, this device's receipt printer (and desktop app settings), display code, refresh, lock. */
export function RegisterMenuModal({ data, deviceId, canLock, onShift, onLock, onClose }: Props) {
  const { toast } = useUI()
  const [keyboard, setKeyboard] = useKeyboardPref()
  const restaurantKeyboard = data.boot?.settings.posLayout?.keyboard as string | undefined
  const choosePrinter = async (m: PrinterMode) => {
    try {
      if (m === 'bluetooth') await connectBluetooth()
      if (m === 'usb') await connectUsb()
      setLocalPrinterMode(m)
      data.setPrinterMode(m)
      toast(`Printing via ${m}`)
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }
  const noSale = async () => {
    await data.call(ordersEndpoints.openDrawer, { body: { reason: 'no_sale', note: 'Opened from POS menu' } }).catch(() => {})
    try {
      const opened = await openCashDrawer(data.printerMode, data.boot?.settings.printer.drawerPin ?? 0)
      toast(opened ? 'Drawer opened' : 'Drawer open logged')
    } catch (e) {
      toast(`Drawer: ${(e as Error).message}`, 'error')
    }
  }
  const app = desktop()
  const modes: PrinterMode[] = app ? ['desktop', 'browser', 'network'] : ['browser', 'network', 'bluetooth', 'usb']
  const modeLabel = (m: PrinterMode) => (m === 'desktop' ? 'This computer' : m === 'browser' ? 'Print dialog' : m[0].toUpperCase() + m.slice(1))
  return (
    <Modal open onClose={onClose} size="sm" title="Register">
      <div className="grid gap-2">
        <Button variant="secondary" size="lg" icon={<Vault className="size-5" />} onClick={onShift}>{data.boot?.shift ? 'Close shift / cash count' : 'Open shift'}</Button>
        <Button variant="secondary" size="lg" icon={<ReceiptText className="size-5" />} onClick={() => void noSale()}>Open cash drawer (no sale)</Button>
        <div className="mt-2 text-xs font-bold uppercase tracking-wide text-muted">Receipt printer on this device</div>
        <div className="grid grid-cols-2 gap-2">
          {modes.map((m) => (
            <Button key={m} variant={data.printerMode === m ? 'primary' : 'secondary'} onClick={() => void choosePrinter(m)} icon={m === 'bluetooth' ? <Bluetooth className="size-4" /> : m === 'desktop' ? <Monitor className="size-4" /> : <Printer className="size-4" />}>{modeLabel(m)}</Button>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted"><Keyboard className="size-3.5" />On-screen keyboard on this device</div>
        <Segmented value={keyboard} onChange={(v: KeyboardPref) => setKeyboard(v)} className="w-full"
          options={[{ value: 'default', label: `Default (${keyboardOn('default', restaurantKeyboard) ? 'on' : 'off'})` }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
        <p className="text-xs text-muted">For touch screens with no keyboard plugged in. Default follows Settings → POS in the Restaurant portal{restaurantKeyboard === 'touch' ? ` (on for touch screens; this one ${hasTouch() ? 'is' : 'is not'} touch)` : ''}.</p>
        {app && <Button variant="secondary" icon={<Settings className="size-4" />} onClick={() => { void app.openSettings(); onClose() }}>Device settings (printers, kiosk lock)</Button>}
        {deviceId && (
          <div className="mt-2 rounded-2xl bg-surface-2 p-3 text-sm">
            Customer display code: <b className="font-display text-lg tracking-widest">{deviceId.slice(0, 8)}</b>
            <div className="text-xs text-muted">Pair a screen as “Customer display” and enter this code on it.</div>
          </div>
        )}
        <Button variant="ghost" icon={<RefreshCw className="size-4" />} onClick={() => { data.reloadAll(); onClose() }}>Refresh</Button>
        {canLock && <Button variant="ghost" icon={<UserRound className="size-4" />} onClick={onLock}>Switch staff (lock)</Button>}
      </div>
    </Modal>
  )
}
