'use client'

import type { ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cx } from '@/lib/format'

export function Spinner({ className, label }: { className?: string; label?: string }) {
  return <div className={cx('flex items-center justify-center gap-2 py-10 text-muted', className)}><Loader2 className="size-5 animate-spin" />{label && <span className="text-sm">{label}</span>}</div>
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-xl bg-surface-2', className)} />
}

export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info'

export function Badge({ tone = 'neutral', children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  const t = { neutral: 'bg-surface-2 text-muted', primary: 'bg-primary-soft text-primary-deep', success: 'bg-success-soft text-success', warning: 'bg-warning-soft text-warning', danger: 'bg-danger-soft text-danger', info: 'bg-info-soft text-info' }[tone]
  return <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold', t, className)}>{dot && <span className="size-1.5 rounded-full bg-current" />}{children}</span>
}
