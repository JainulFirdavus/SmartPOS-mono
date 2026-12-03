'use client'

import { useCallback, useEffect, useState } from 'react'

/** This device's choice for the on-screen keyboard; "default" follows Settings → POS in the Restaurant portal. */
export type KeyboardPref = 'default' | 'on' | 'off'
const KEY = 'pos.keyboard'
const EVENT = 'pos-keyboard-pref'

const read = (): KeyboardPref => {
  const v = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY)
  return v === 'on' || v === 'off' ? v : 'default'
}

export function useKeyboardPref() {
  const [pref, setPref] = useState<KeyboardPref>('default')
  useEffect(() => {
    setPref(read())
    const sync = () => setPref(read())
    window.addEventListener(EVENT, sync)
    window.addEventListener('storage', sync)
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener('storage', sync) }
  }, [])
  const choose = useCallback((p: KeyboardPref) => {
    if (p === 'default') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, p)
    window.dispatchEvent(new Event(EVENT))
  }, [])
  return [pref, choose] as const
}

/** Is there a touch screen? (Touch POS terminals, tablets.) */
export const hasTouch = () => typeof window !== 'undefined' && (navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches)

/** The device choice wins; otherwise the restaurant setting: off, touch screens only, or always. */
export function keyboardOn(pref: KeyboardPref, setting: string | undefined) {
  if (pref !== 'default') return pref === 'on'
  if (setting === 'on') return true
  if (setting === 'touch') return hasTouch()
  return false
}
