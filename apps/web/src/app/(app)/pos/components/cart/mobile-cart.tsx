'use client'

import type { ReactNode } from 'react'

type Props = { count: number; label: string; total: string; open: boolean; onOpen: () => void; onClose: () => void; children: ReactNode }

/** Phones and small tablets: a cart button at the bottom that opens the order panel as a sheet. */
export function MobileCart({ count, label, total, open, onOpen, onClose, children }: Props) {
  return (
    <>
      <button onClick={onOpen} className="fixed inset-x-3 bottom-3 z-20 flex h-16 items-center gap-3 rounded-2xl bg-primary px-4 text-on-primary shadow-2xl lg:hidden" style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
        <span className="grid size-10 place-items-center rounded-xl bg-white/20 font-bold">{count}</span>
        <span className="font-bold">{label}</span>
        <span className="ml-auto font-display text-xl font-extrabold">{total}</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <div className="rp-scrim absolute inset-0 bg-black/50" onClick={onClose} />
          <div className="rp-popup animate-pop absolute inset-x-0 bottom-0 top-12 rounded-t-3xl bg-surface">{children}</div>
        </div>
      )}
    </>
  )
}
