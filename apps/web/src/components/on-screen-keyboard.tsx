'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowBigUp, ChevronDown, CornerDownLeft, Delete } from 'lucide-react'
import { cx } from '@/lib/format'

/**
 * On-screen keyboard for touch screens with no keyboard plugged in (POS, later kiosk).
 * It opens when a text box gets focus and picks its layout from the box:
 *   number / decimal boxes → number pad, phone boxes → phone pad, email → letters with @, the rest → letters.
 * Typing goes through the normal input events, so React forms work unchanged. The device's own keyboard
 * is held back while it is open (inputmode="none"). A box can opt out with data-osk="off".
 */
export type KeyboardSize = 'sm' | 'md' | 'lg'
type Layout = 'text' | 'email' | 'numeric' | 'decimal' | 'tel'
type Field = HTMLInputElement | HTMLTextAreaElement

const TEXT_TYPES = new Set(['', 'text', 'search', 'email', 'tel', 'number', 'password', 'url'])
const KEY_H: Record<KeyboardSize, string> = { sm: 'h-10 text-base', md: 'h-12 text-lg', lg: 'h-14 text-xl' }

const LETTERS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
const SYMBOLS = ['1234567890', '-/:;()&@"', '.,?!\'#%+=']

function isField(el: EventTarget | null): el is Field {
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled && el.dataset.osk !== 'off'
  if (el instanceof HTMLInputElement) return TEXT_TYPES.has(el.type) && !el.readOnly && !el.disabled && el.dataset.osk !== 'off'
  return false
}

/** The layout a box asks for (its type, inputmode and step). */
function layoutFor(el: Field, originalType: string): Layout {
  const mode = el.getAttribute('inputmode') === 'none' ? el.dataset.oskMode ?? '' : el.inputMode
  if (originalType === 'tel' || mode === 'tel') return 'tel'
  if (mode === 'decimal') return 'decimal'
  if (mode === 'numeric') return 'numeric'
  if (originalType === 'number') {
    const step = el.getAttribute('step')
    return step && (step === 'any' || !Number.isInteger(Number(step))) ? 'decimal' : 'numeric'
  }
  if (originalType === 'email') return 'email'
  return 'text'
}

/** Sets a value so React sees it, keeping the caret in the right place. */
function writeValue(el: Field, value: string, caret: number) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  try { el.setSelectionRange(caret, caret) } catch { /* some types have no caret */ }
}

function selection(el: Field) {
  try {
    const start = el.selectionStart
    const end = el.selectionEnd
    if (start != null && end != null) return [start, end] as const
  } catch { /* fall through */ }
  return [el.value.length, el.value.length] as const
}

function insert(el: Field, text: string) {
  if (el.maxLength > 0 && el.value.length >= el.maxLength) return
  const [s, e] = selection(el)
  writeValue(el, el.value.slice(0, s) + text + el.value.slice(e), s + text.length)
}

function backspace(el: Field) {
  const [s, e] = selection(el)
  if (s !== e) return writeValue(el, el.value.slice(0, s) + el.value.slice(e), s)
  if (s === 0) return
  writeValue(el, el.value.slice(0, s - 1) + el.value.slice(s), s - 1)
}

/** Enter: the box's own Enter handler first; otherwise a new line (notes), submit the form, or close the keyboard. */
function enter(el: Field, close: () => void) {
  const ev = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })
  const handled = !el.dispatchEvent(ev)
  if (handled) return
  if (el instanceof HTMLTextAreaElement) return insert(el, '\n')
  if (el.form) {
    el.form.requestSubmit()
    return
  }
  close()
}

export function OnScreenKeyboard({ enabled, size = 'md' }: { enabled: boolean; size?: KeyboardSize }) {
  const [target, setTarget] = useState<Field | null>(null)
  const [layout, setLayout] = useState<Layout>('text')
  const [shift, setShift] = useState<'off' | 'once' | 'lock'>('off')
  const [symbols, setSymbols] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const restore = useRef<{ el: Field; type: string; inputMode: string | null } | null>(null)
  /** What is typed into a number box (null for other boxes). */
  const numBuf = useRef<string | null>(null)
  const [numView, setNumView] = useState<string | null>(null)

  /** Puts the box back as it was (inputmode) when the keyboard leaves it. */
  const release = useCallback(() => {
    const r = restore.current
    if (!r) return
    restore.current = null
    if (r.inputMode == null) r.el.removeAttribute('inputmode')
    else r.el.setAttribute('inputmode', r.inputMode)
    delete r.el.dataset.oskMode
  }, [])

  const open = useCallback((el: Field) => {
    if (restore.current?.el !== el) {
      release()
      const type = el instanceof HTMLInputElement ? el.type : 'textarea'
      const inputMode = el.getAttribute('inputmode')
      restore.current = { el, type, inputMode }
      const l = layoutFor(el, type)
      // A number box cannot hold "12." (and React resets its type on every render), so the keyboard keeps
      // what is typed itself, shows it on the pad, and gives the box each complete number.
      numBuf.current = type === 'number' ? el.value : null
      setNumView(numBuf.current)
      if (inputMode) el.dataset.oskMode = inputMode
      el.setAttribute('inputmode', 'none') // keep the tablet's own keyboard closed
      setLayout(l)
      setSymbols(false)
      setShift(l === 'text' && !el.value ? 'once' : 'off')
    }
    setTarget(el)
  }, [release])

  const close = useCallback(() => {
    setTarget(null)
    const el = restore.current?.el
    release()
    el?.blur()
  }, [release])

  useEffect(() => {
    if (!enabled) {
      setTarget(null)
      release()
      return
    }
    const onFocus = (e: FocusEvent) => { if (isField(e.target)) open(e.target) }
    // Tapping the box again brings the keyboard back after "hide".
    const onTap = (e: PointerEvent) => { if (isField(e.target) && document.activeElement === e.target) open(e.target) }
    const onBlur = (e: FocusEvent) => {
      if (e.target !== restore.current?.el) return
      // Focus moving to another box re-opens there; anywhere else closes.
      setTimeout(() => {
        if (isField(document.activeElement)) return
        setTarget(null)
        release()
      }, 0)
    }
    document.addEventListener('focusin', onFocus)
    document.addEventListener('pointerup', onTap)
    document.addEventListener('focusout', onBlur)
    if (isField(document.activeElement)) open(document.activeElement)
    return () => {
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('pointerup', onTap)
      document.removeEventListener('focusout', onBlur)
    }
  }, [enabled, open, release])

  // A box that leaves the page (popup closed) closes the keyboard.
  useEffect(() => {
    if (!target) return
    const t = setInterval(() => { if (!target.isConnected) { setTarget(null); release() } }, 400)
    return () => clearInterval(t)
  }, [target, release])

  // Room for the keyboard: pages and popups pad their bottom by --osk-h.
  useLayoutEffect(() => {
    const html = document.documentElement
    if (!target || !box.current) {
      html.style.removeProperty('--osk-h')
      return
    }
    const set = () => html.style.setProperty('--osk-h', `${box.current?.offsetHeight ?? 0}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(box.current)
    requestAnimationFrame(() => target.scrollIntoView({ block: 'nearest' }))
    return () => {
      ro.disconnect()
      html.style.removeProperty('--osk-h')
    }
  }, [target, layout])

  useEffect(() => () => release(), [release])

  if (!target) return null

  /** Number box: update the typed text and give the box the number ("12." shows as 12 until the next digit). */
  const setNumber = (text: string) => {
    numBuf.current = text
    setNumView(text)
    const shown = text.endsWith('.') ? text.slice(0, -1) : text
    writeValue(target, shown, shown.length)
  }
  /** The box was changed some other way (a preset button…): start from what it shows now. */
  const synced = () => {
    const b = numBuf.current ?? ''
    if (target.value !== (b.endsWith('.') ? b.slice(0, -1) : b)) numBuf.current = target.value
    return numBuf.current ?? ''
  }
  const type = (text: string) => {
    if (numBuf.current != null) return setNumber(synced() + text)
    insert(target, shift !== 'off' ? text.toUpperCase() : text)
    if (shift === 'once') setShift('off')
  }
  const del = () => (numBuf.current != null ? setNumber(synced().slice(0, -1)) : backspace(target))
  const clear = () => (numBuf.current != null ? setNumber('') : writeValue(target, '', 0))
  const hasDot = () => (numBuf.current != null ? synced() : target.value).includes('.')
  const k = KEY_H[size]
  const numeric = layout === 'numeric' || layout === 'decimal' || layout === 'tel'

  return createPortal(
    <div ref={box} data-osk-panel onPointerDown={(e) => e.preventDefault()}
      className="no-select fixed inset-x-0 bottom-0 z-[70] border-t-2 border-primary/40 bg-surface-2/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_30px_rgba(0,0,0,.18)] backdrop-blur">
      {numeric ? (
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1.5">
          {numView != null && (
            <div className="col-span-4 truncate rounded-xl border-2 border-primary bg-surface px-3 py-1.5 text-right font-display text-2xl font-bold tabular shadow-card" aria-live="polite">
              {numView || <span className="text-faint">0</span>}
            </div>
          )}
          {['7', '8', '9'].map((d) => <Key key={d} k={k} onPress={() => type(d)}>{d}</Key>)}
          <Key k={k} tone="muted" repeat onPress={del} label="Delete"><Delete className="size-5" /></Key>
          {['4', '5', '6'].map((d) => <Key key={d} k={k} onPress={() => type(d)}>{d}</Key>)}
          <Key k={k} tone="muted" onPress={clear}>Clear</Key>
          {['1', '2', '3'].map((d) => <Key key={d} k={k} onPress={() => type(d)}>{d}</Key>)}
          <Key k={k} tone="primary" className="row-span-2 !h-auto" onPress={() => enter(target, close)}>Done</Key>
          {layout === 'tel' ? <Key k={k} onPress={() => type('+')}>+</Key> : <Key k={k} onPress={() => type('00')}>00</Key>}
          <Key k={k} onPress={() => type('0')}>0</Key>
          {layout === 'decimal' ? <Key k={k} onPress={() => { if (!hasDot()) type(numBuf.current === '' ? '0.' : '.') }}>.</Key>
            : <Key k={k} tone="muted" onPress={close} label="Hide keyboard"><ChevronDown className="size-5" /></Key>}
        </div>
      ) : (
        <div className="mx-auto grid max-w-5xl gap-1.5">
          {!symbols && (
            <Row>{'1234567890'.split('').map((c) => <Key key={c} k={k} onPress={() => type(c)}>{c}</Key>)}</Row>
          )}
          {(symbols ? SYMBOLS : LETTERS).map((row, i) => (
            <Row key={row} indent={!symbols && i === 1}>
              {!symbols && i === 2 && (
                <Key k={k} tone={shift === 'off' ? 'muted' : 'primary'} wide label="Shift"
                  onPress={() => setShift((s) => (s === 'off' ? 'once' : s === 'once' ? 'lock' : 'off'))}>
                  <ArrowBigUp className={cx('size-5', shift === 'lock' && 'fill-current')} />
                </Key>
              )}
              {row.split('').map((c) => <Key key={c} k={k} onPress={() => type(c)}>{shift !== 'off' && !symbols ? c.toUpperCase() : c}</Key>)}
              {i === 2 && <Key k={k} tone="muted" wide repeat onPress={() => backspace(target)} label="Delete"><Delete className="size-5" /></Key>}
            </Row>
          ))}
          <Row>
            <Key k={k} tone="muted" wide onPress={() => setSymbols((s) => !s)}>{symbols ? 'ABC' : '?123'}</Key>
            {layout === 'email' && <Key k={k} tone="muted" onPress={() => type('@')}>@</Key>}
            <Key k={k} className="flex-[5]" onPress={() => type(' ')} label="Space">space</Key>
            <Key k={k} tone="muted" onPress={() => type(layout === 'email' ? '.' : ',')}>{layout === 'email' ? '.' : ','}</Key>
            <Key k={k} tone="primary" wide onPress={() => enter(target, close)} label="Enter">
              {target instanceof HTMLTextAreaElement ? <CornerDownLeft className="size-5" /> : 'Done'}
            </Key>
            <Key k={k} tone="muted" onPress={close} label="Hide keyboard"><ChevronDown className="size-5" /></Key>
          </Row>
        </div>
      )}
    </div>,
    document.body,
  )
}

function Row({ children, indent }: { children: ReactNode; indent?: boolean }) {
  return <div className={cx('flex gap-1.5', indent && 'px-[4.5%]')}>{children}</div>
}

/** One key. Acts on press (not on release) for speed; Delete repeats while held. */
function Key({ children, onPress, k, tone = 'key', wide, repeat, label, className }: {
  children: ReactNode; onPress: () => void; k: string; tone?: 'key' | 'muted' | 'primary'; wide?: boolean; repeat?: boolean; label?: string; className?: string
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stop = () => { if (timer.current) clearTimeout(timer.current); timer.current = null }
  useEffect(() => stop, [])
  const press = (e: React.PointerEvent) => {
    e.preventDefault()
    onPress()
    if (!repeat) return
    const again = (delay: number) => { timer.current = setTimeout(() => { onPress(); again(60) }, delay) }
    again(400)
  }
  return (
    <button type="button" tabIndex={-1} aria-label={label} onPointerDown={press} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      className={cx('grid min-w-0 flex-1 place-items-center rounded-xl border-2 font-semibold text-ink transition active:scale-95 active:border-primary', k, wide && 'flex-[1.5]',
        // Same look as a chosen option in the portal's option pickers: theme-colour border, bold.
        tone === 'primary' ? 'border-primary bg-surface font-bold shadow-card' : tone === 'muted' ? 'border-line bg-surface-2 text-muted' : 'border-line bg-surface shadow-sm', className)}>
      {children}
    </button>
  )
}
