'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { MonitorSmartphone } from 'lucide-react'
import { ThemeRoot } from '@/components/theme'
import { Button, Spinner } from '@/components/ui'
import { api, claimsOf, setToken } from '@/services/api'
import { useToken } from '@/hooks'
import Terminal from './terminal'
import { identityEndpoints } from '@/services/endpoints'
import { PinPad } from './components/pin-pad'

/**
 * POS entry: the screen must be a paired device (or an owner/manager testing in their browser,
 * or a super admin in a "log in as" support session),
 * then staff sign in with their PIN. PIN sessions last a shift (14 h) or until "Lock".
 */
export default function PosPage() {
  const device = useToken('device')
  const staff = useToken('staff')
  const user = useToken('user')
  const support = useToken('support')
  const [deviceInfo, setDeviceInfo] = useState<{ name: string; merchant: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const dc = claimsOf(device ?? null)
  const sc = claimsOf(staff ?? null)
  const uc = claimsOf(user ?? null)
  const spc = claimsOf(support ?? null)
  const devicePos = dc && ['POS', 'MOBILE_POS'].includes(dc.dtype)
  // Support session first: a super admin's own user token has no restaurant.
  const ownerToken = support && spc?.mid ? support : uc && uc.mid && ['owner', 'manager'].includes(uc.role) ? user : null
  const ownerMode = !devicePos && !!ownerToken

  useEffect(() => {
    if (!device || !devicePos) return
    api(identityEndpoints.me, { token: device })
      .then((r) => setDeviceInfo({ name: r.device.name, merchant: r.merchant.name }))
      .catch((e) => {
        if (e.status === 401) { setToken('device', null); setToken('staff', null) }
        else setError(e.message)
      })
  }, [device, devicePos])

  if (device === undefined || staff === undefined || user === undefined || support === undefined) return <ThemeRoot theme="pos"><Spinner className="min-h-dvh" /></ThemeRoot>

  if (!devicePos && !ownerMode) {
    return (
      <ThemeRoot theme="pos" className="grid min-h-dvh place-items-center p-6">
        <div className="max-w-md text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-primary-soft text-primary"><MonitorSmartphone className="size-8" /></span>
          <h1 className="mt-5 font-display text-3xl font-extrabold">This screen is not a POS yet</h1>
          <p className="mt-3 text-muted">{dc ? `It is paired as a ${dc.dtype}. ` : ''}In the restaurant portal open <b>Devices → Add device → POS</b>, then enter the code here.</p>
          <div className="mt-6 flex justify-center gap-3"><Link href="/pair"><Button size="lg">Pair this device</Button></Link><Link href="/login"><Button size="lg" variant="secondary">Owner sign in</Button></Link></div>
        </div>
      </ThemeRoot>
    )
  }

  // Owner/manager testing without a paired device uses their own session.
  if (ownerMode) return <Terminal token={ownerToken!} mode="owner" deviceType="POS" onLock={() => {}} />

  const staffValid = sc && sc.did === dc!.sub
  if (!staffValid) return <PinPad deviceToken={device!} deviceName={deviceInfo?.name ?? dc!.name} merchant={deviceInfo?.merchant ?? ''} error={error} />
  return <Terminal token={staff!} mode="staff" deviceType={dc!.dtype} deviceId={dc!.sub} onLock={() => setToken('staff', null)} />
}
