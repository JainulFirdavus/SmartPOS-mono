'use client'

import { DeviceGate } from '@/components/device-gate'
import { Kiosk } from './components/kiosk'

/** Self-ordering kiosk: attract screen → eat here / take away → menu → options → review → queue number. */
export default function KioskPage() {
  return <DeviceGate types={['KIOSK']} theme="kiosk" label="Self-ordering kiosk">{(token) => <Kiosk token={token} />}</DeviceGate>
}
