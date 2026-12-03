'use client'

import { Bluetooth, Printer, Usb } from 'lucide-react'
import { Button, Card, CardHeader, Field, Input, Segmented, Toggle, useUI } from '@/components/ui'
import { bluetoothSupported, connectBluetooth, connectUsb, printTest, usbSupported } from '@/services/printing'
import { type SettingsTabProps } from '../settings.config'

/** Receipt printer, cash drawer and kitchen ticket printer. */
export function PrinterTab({ s, set, setIn, onTestNetwork }: SettingsTabProps & { onTestNetwork: (target: 'receipt' | 'kitchen') => void }) {
  const { toast } = useUI()
  const testNetwork = onTestNetwork
  return (
    <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Receipt printer" subtitle="Default for every POS. Each device can switch to its own Bluetooth/USB printer from the POS menu." icon={<Printer className="size-5" />} />
          <div className="grid gap-4">
            <Field label="Connection"><Segmented value={s.printer.mode} onChange={(v) => setIn('printer', 'mode', v)} options={[{ value: 'browser', label: 'Print dialog' }, { value: 'network', label: 'Network (IP)' }, { value: 'bluetooth', label: 'Bluetooth' }, { value: 'usb', label: 'USB' }]} /></Field>
            {s.printer.mode === 'network' && <div className="grid grid-cols-[1fr_100px] gap-3"><Field label="Printer IP"><Input value={s.printer.host} placeholder="192.168.1.100" onChange={(e) => setIn('printer', 'host', e.target.value)} /></Field><Field label="Port"><Input type="number" value={s.printer.port} onChange={(e) => setIn('printer', 'port', e.target.value)} /></Field></div>}
            <Field label="Paper width"><Segmented value={String(s.printer.width)} onChange={(v) => setIn('printer', 'width', Number(v))} options={[{ value: '80', label: '80 mm' }, { value: '58', label: '58 mm' }]} /></Field>
            <Toggle checked={s.printer.autoPrint} onChange={(v) => setIn('printer', 'autoPrint', v)} label="Print a receipt after every payment" />
            <Toggle checked={s.printer.openDrawerOnCash} onChange={(v) => setIn('printer', 'openDrawerOnCash', v)} label="Open the cash drawer on cash payments" description="The drawer plugs into the printer’s DK port" />
            <Field label="Drawer connector" hint="Most drawers use pin 2. Try pin 5 if the drawer does not open."><Segmented value={String(s.printer.drawerPin)} onChange={(v) => setIn('printer', 'drawerPin', Number(v))} options={[{ value: '0', label: 'Pin 2 (standard)' }, { value: '1', label: 'Pin 5' }]} /></Field>
            <Field label="Receipt footer"><Input value={s.receiptFooter} onChange={(e) => set('receiptFooter', e.target.value)} /></Field>
            <div className="flex flex-wrap gap-2">
              {s.printer.mode === 'network' && <Button variant="secondary" onClick={() => testNetwork('receipt')}>Send test page</Button>}
              {bluetoothSupported() && <Button variant="secondary" icon={<Bluetooth className="size-4" />} onClick={async () => { try { await connectBluetooth(); await printTest('bluetooth', s.storeName, s.printer.width); toast('Bluetooth printer works') } catch (e) { toast((e as Error).message, 'error') } }}>Test Bluetooth printer</Button>}
              {usbSupported() && <Button variant="secondary" icon={<Usb className="size-4" />} onClick={async () => { try { await connectUsb(); await printTest('usb', s.storeName, s.printer.width); toast('USB printer works') } catch (e) { toast((e as Error).message, 'error') } }}>Test USB printer</Button>}
            </div>
          </div>
        </Card>
        <Card><CardHeader title="Kitchen tickets" subtitle="Print each accepted order in the kitchen (in addition to the kitchen display)" />
          <div className="grid gap-4">
            <Field label="Kitchen printer"><Segmented value={s.printer.kitchenMode} onChange={(v) => setIn('printer', 'kitchenMode', v)} options={[{ value: 'none', label: 'Off' }, { value: 'network', label: 'Network (IP)' }]} /></Field>
            {s.printer.kitchenMode === 'network' && <>
              <div className="grid grid-cols-[1fr_100px] gap-3"><Field label="Kitchen printer IP"><Input value={s.printer.kitchenHost} onChange={(e) => setIn('printer', 'kitchenHost', e.target.value)} /></Field><Field label="Port"><Input type="number" value={s.printer.kitchenPort} onChange={(e) => setIn('printer', 'kitchenPort', e.target.value)} /></Field></div>
              <Button variant="secondary" className="w-fit" onClick={() => testNetwork('kitchen')}>Send test page</Button>
            </>}
            <p className="text-xs text-muted">Network printing is done by the print service, so the server must be on the same network as the printer. Bluetooth and USB printers are driven directly by the POS device.</p>
          </div>
        </Card>
      </div>
  )
}
