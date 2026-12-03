'use client'

import Link from 'next/link'
import { Lock } from 'lucide-react'
import { Button } from './button'
import { Card } from './card'

/* ---------------- Plan gating ---------------- */

export function UpgradeNotice({ feature, message, href = '/portal/billing' }: { feature: string; message?: string; href?: string }) {
  return (
    <Card className="flex flex-col items-center gap-3 py-12 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary-deep"><Lock className="size-6" /></span>
      <div className="font-display text-lg font-bold">{feature} is not in your plan</div>
      <p className="max-w-md text-sm text-muted">{message ?? 'Upgrade your plan or add the add-on to unlock it. Your data stays safe in the meantime.'}</p>
      <Link href={href}><Button>See plans & upgrade</Button></Link>
    </Card>
  )
}
