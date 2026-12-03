'use client'

import { useEffect, useRef } from 'react'

/**
 * RFID / NFC card readers that act as a keyboard (USB or Bluetooth "HID" readers) type the card number in a few
 * milliseconds and press Enter. This listens for that burst anywhere on the page, outside text boxes
 * (they keep their own typing, so a card can still be tapped into a field in the portal).
 */
export function useCardScanner(onScan: (uid: string) => void, enabled = true) {
  const handler = useRef(onScan)
  handler.current = onScan

  useEffect(() => {
    if (!enabled) return
    let buffer = ''
    let last = 0
    const onKey = (e: KeyboardEvent) => {
      const t = e.target
      if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
      const now = performance.now()
      // People type slower than ~80 ms a key; a reader is much faster. A slow key starts over.
      if (now - last > 80) buffer = ''
      last = now
      if (e.key === 'Enter') {
        if (buffer.length >= 4) {
          e.preventDefault()
          e.stopPropagation()
          handler.current(buffer)
        }
        buffer = ''
      } else if (e.key.length === 1 && /[0-9A-Za-z]/.test(e.key)) {
        buffer += e.key
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [enabled])
}
