'use client'

import { DeviceGate } from '@/components/device-gate'
import { Kds } from './components/kds-board'

/** Kitchen display: tickets by station, live timers per order and per item, every start/done tracked. */
export default function KdsPage() {
  return <DeviceGate types={['KDS']} theme="kds" label="Kitchen display">{(token) => <Kds token={token} />}</DeviceGate>
}
