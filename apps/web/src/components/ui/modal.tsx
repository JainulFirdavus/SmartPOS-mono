'use client'

import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cx } from '@/lib/format'
import { IconButton } from './button'

/* ---------------- Modal ---------------- */

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title?: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' | 'full' }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])
  if (!open || !mounted) return null
  const width = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl', full: 'max-w-6xl' }[size]
  return createPortal(
    // pb / max-h: room for the on-screen keyboard (--osk-h) when it is open.
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 pb-[var(--osk-h,0px)] sm:items-center sm:p-4 sm:pb-[calc(1rem_+_var(--osk-h,0px))]" role="dialog" aria-modal="true">
      <div className="rp-scrim absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cx('rp-popup animate-pop relative flex max-h-[calc(92dvh_-_var(--osk-h,0px))] w-full flex-col rounded-t-3xl border border-line bg-surface text-ink shadow-2xl sm:rounded-3xl', width)}>
        {(title || subtitle) && (
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
            <div>
              {title && <h2 className="font-display text-lg font-bold">{title}</h2>}
              {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
            </div>
            <IconButton label="Close" onClick={onClose}><X className="size-5" /></IconButton>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 scroll-thin">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
