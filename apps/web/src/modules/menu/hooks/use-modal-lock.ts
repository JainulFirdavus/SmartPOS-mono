'use client'

import { useEffect } from 'react'

/** While `open`, the page behind cannot scroll and Escape calls `onClose`. */
export function useModalLock(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape) }
  }, [open, onClose])
}
