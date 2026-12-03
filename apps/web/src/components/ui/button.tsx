'use client'

import { forwardRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cx } from '@/lib/format'

export /* ---------------- Buttons ---------------- */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'soft'

export type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

export const VARIANT: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-deep shadow-[0_8px_20px_-10px_var(--primary)]',
  secondary: 'bg-surface text-ink border border-line hover:bg-surface-2',
  ghost: 'text-ink hover:bg-surface-2',
  danger: 'bg-danger text-white hover:opacity-90',
  success: 'bg-success text-white hover:opacity-90',
  soft: 'bg-primary-soft text-primary-deep hover:brightness-95',
}

export const SIZE: Record<Size, string> = {
  xs: 'h-7 px-2.5 text-xs gap-1 rounded-lg',
  sm: 'h-9 px-3 text-sm gap-1.5 rounded-xl',
  md: 'h-11 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-13 px-5 text-base gap-2 rounded-2xl',
  xl: 'h-16 px-6 text-lg gap-3 rounded-2xl',
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean; icon?: ReactNode; full?: boolean }

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = 'primary', size = 'md', loading, icon, full, className, children, disabled, type = 'button', ...rest }, ref) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} className={cx('inline-flex items-center justify-center font-semibold whitespace-nowrap transition active:scale-[.97] disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none', VARIANT[variant], SIZE[size], full && 'w-full', className)} {...rest}>
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  )
})

export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx('inline-grid size-9 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink active:scale-95 cursor-pointer disabled:pointer-events-none disabled:opacity-30', className)} {...rest}>
      {children}
    </button>
  )
}
