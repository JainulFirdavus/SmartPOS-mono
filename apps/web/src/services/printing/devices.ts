'use client'

import { desktop, desktopError } from '@/services/desktop'

/** Bluetooth (Web Bluetooth) and USB (WebUSB) ESC/POS printers: connect once, then send raw bytes. */

type BTChar = { writeValueWithoutResponse?: (d: BufferSource) => Promise<void>; writeValue: (d: BufferSource) => Promise<void> }
let btChar: BTChar | null = null
let usbDevice: any = null
let usbEndpoint = 1

// Common BLE printer service/characteristic UUIDs (generic 18f0 / ISSC / Nordic UART style).
const BT_SERVICES = ['000018f0-0000-1000-8000-00805f9b34fb', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2', '49535343-fe7d-4ae5-8fa9-9fafd205e455', '6e400001-b5a3-f393-e0a9-e50e24dcca9e']

export const bluetoothSupported = () => typeof navigator !== 'undefined' && 'bluetooth' in navigator
export const usbSupported = () => typeof navigator !== 'undefined' && 'usb' in navigator

export async function connectBluetooth() {
  const nav = navigator as any
  if (!nav.bluetooth) throw new Error('Bluetooth printing needs Chrome on Android or a desktop with Bluetooth.')
  const device = await nav.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: BT_SERVICES })
  const server = await device.gatt.connect()
  for (const uuid of BT_SERVICES) {
    try {
      const service = await server.getPrimaryService(uuid)
      const chars = await service.getCharacteristics()
      const writable = chars.find((c: any) => c.properties.writeWithoutResponse || c.properties.write)
      if (writable) {
        btChar = writable
        localStorage.setItem('rp.printer.bt', device.name ?? 'Bluetooth printer')
        return device.name as string
      }
    } catch { /* try next service */ }
  }
  throw new Error('This Bluetooth device does not look like a receipt printer.')
}

export async function connectUsb() {
  const nav = navigator as any
  if (!nav.usb) throw new Error('USB printing needs Chrome or Edge.')
  const device = await nav.usb.requestDevice({ filters: [] })
  await device.open()
  if (device.configuration === null) await device.selectConfiguration(1)
  const iface = device.configuration.interfaces.find((i: any) => i.alternate.endpoints.some((e: any) => e.direction === 'out'))
  if (!iface) throw new Error('This USB device has no printer output.')
  await device.claimInterface(iface.interfaceNumber)
  usbEndpoint = iface.alternate.endpoints.find((e: any) => e.direction === 'out').endpointNumber
  usbDevice = device
  localStorage.setItem('rp.printer.usb', device.productName ?? 'USB printer')
  return device.productName as string
}

async function writeBluetooth(bytes: Uint8Array) {
  if (!btChar) await connectBluetooth()
  // BLE packets are small; send in chunks.
  for (let i = 0; i < bytes.length; i += 180) {
    const chunk = bytes.slice(i, i + 180)
    if (btChar!.writeValueWithoutResponse) await btChar!.writeValueWithoutResponse(chunk)
    else await btChar!.writeValue(chunk)
    await new Promise((r) => setTimeout(r, 20))
  }
}

async function writeUsb(bytes: Uint8Array) {
  if (!usbDevice) await connectUsb()
  await usbDevice.transferOut(usbEndpoint, bytes)
}

/** desktop: the Smart POS desktop app prints to the printers set up on this computer (see services/desktop.ts). */
export type PrinterMode = 'browser' | 'network' | 'bluetooth' | 'usb' | 'desktop'

/** Modes that take ESC/POS bytes from this screen. */
export const sendsBytes = (mode: PrinterMode) => mode === 'bluetooth' || mode === 'usb' || mode === 'desktop'

export async function sendBytes(mode: PrinterMode, bytes: Uint8Array, target: 'receipt' | 'kitchen' = 'receipt') {
  if (mode === 'desktop') {
    const app = desktop()
    if (!app) throw new Error('Open this screen in the Smart POS desktop app to use its printers')
    return app.print(target, bytes).catch((e) => { throw desktopError(e) })
  }
  if (mode === 'bluetooth') return writeBluetooth(bytes)
  if (mode === 'usb') return writeUsb(bytes)
  throw new Error('This printer mode does not take raw bytes')
}
