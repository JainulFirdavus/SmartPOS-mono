'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { TouchEvent } from 'react'
import { useModalLock } from './use-modal-lock'

export type OfferSheetState = 'closed' | 'open' | 'closing'

/**
 * The offers sheet: opens once per visit when there are offers, closes with an animation,
 * and can be dragged down to close on touch screens.
 */
export function useOfferSheet(slug: string, offerCount: number) {
  const [state, setState] = useState<OfferSheetState>('closed')
  const sheetRef = useRef<HTMLElement>(null)
  const dragStart = useRef<number | null>(null)

  useEffect(() => {
    if (!offerCount) return
    const key = `mb-offers-seen:${slug}`
    try { if (sessionStorage.getItem(key)) return } catch { /* storage blocked */ }
    const timer = window.setTimeout(() => {
      try { sessionStorage.setItem(key, '1') } catch { /* ignore */ }
      setState('open')
    }, 650)
    return () => window.clearTimeout(timer)
  }, [offerCount, slug])

  const close = useCallback(() => {
    setState((s) => (s === 'open' ? 'closing' : s))
    window.setTimeout(() => setState('closed'), 280)
  }, [])
  useModalLock(state === 'open', close)

  const touch = {
    onTouchStart(event: TouchEvent) {
      const sheet = sheetRef.current
      if (sheet && sheet.scrollTop <= 0) dragStart.current = event.touches[0].clientY
    },
    onTouchMove(event: TouchEvent) {
      const sheet = sheetRef.current
      if (dragStart.current === null || !sheet) return
      sheet.style.transition = 'none'
      sheet.style.transform = `translateY(${Math.max(0, event.touches[0].clientY - dragStart.current)}px)`
    },
    onTouchEnd(event: TouchEvent) {
      const sheet = sheetRef.current
      if (dragStart.current === null || !sheet) return
      const distance = event.changedTouches[0].clientY - dragStart.current
      dragStart.current = null
      sheet.style.transition = ''
      sheet.style.transform = ''
      if (distance > 90) close()
    },
  }

  return { state, open: () => setState('open'), close, sheetRef, touch }
}
