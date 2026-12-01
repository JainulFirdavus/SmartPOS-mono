'use client'

import type { ReactNode } from 'react'
import { cx } from '@/lib/format'

/* ---------------- Table ---------------- */

export function Table({ head, children, className }: { head: ReactNode[]; children: ReactNode; className?: string }) {
  return (
    <div className={cx('overflow-x-auto scroll-thin', className)}>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>{head.map((h, i) => <th key={i} className="whitespace-nowrap border-b border-line px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted">{h}</th>)}</tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0 [&>tr:hover]:bg-surface-2/60 [&_td]:px-4 [&_td]:py-3">{children}</tbody>
      </table>
    </div>
  )
}
