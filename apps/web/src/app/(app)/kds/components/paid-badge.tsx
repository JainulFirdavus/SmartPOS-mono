'use client'

import { CircleDollarSign } from 'lucide-react'
import { cx } from '@/lib/format'

export function PaidBadge({ paid, big }: { paid: boolean; big?: boolean }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full font-extrabold uppercase tracking-wide', big ? 'px-3 py-1 text-sm' : 'px-2.5 py-0.5 text-xs', paid ? 'bg-success text-white' : 'bg-danger text-white')}><CircleDollarSign className={big ? 'size-4' : 'size-3.5'} />{paid ? 'Paid' : 'Not paid'}</span>
}
