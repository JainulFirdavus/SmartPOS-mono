'use client'

import { useCallback, useEffect, useState } from 'react'
import type { CartLine, MenuDish, ModifierGroup, OrderMenu, TableInfo } from '../menu.types'
import { pricing } from '../menu.utils'

/**
 * The guest's cart at a table, kept in this phone's storage per table so a refresh does not lose it.
 * Also gives the short "Added …" message shown after adding a dish.
 */
export function useGuestCart(menu: OrderMenu, table?: TableInfo) {
  const storageKey = table ? `rp.cart.${table.token}` : ''
  const [cart, setCart] = useState<CartLine[]>([])
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!storageKey) return
    try { setCart(JSON.parse(localStorage.getItem(storageKey) || '[]')) } catch { /* ignore */ }
  }, [storageKey])
  useEffect(() => {
    if (!storageKey) return
    try { localStorage.setItem(storageKey, JSON.stringify(cart)) } catch { /* ignore */ }
  }, [cart, storageKey])

  const flash = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2200)
  }, [])

  /** Option groups that apply to a dish. */
  const groupsFor = useCallback((item: MenuDish) => (item.modifierGroupIds ?? []).map((id) => menu.modifierGroups?.find((g) => g.id === id)).filter(Boolean) as ModifierGroup[], [menu.modifierGroups])

  /** Adds a dish with its options and note; the same dish + options + note adds to the existing line (max 99). */
  const addLine = useCallback((item: MenuDish, qty: number, modifierIds: string[], note: string) => {
    const { sale } = pricing(item)
    const mods = groupsFor(item).flatMap((g) => g.modifiers).filter((m) => modifierIds.includes(m.id))
    const unit = Math.round((sale + mods.reduce((s, m) => s + m.priceDelta, 0)) * 100) / 100
    const key = `${item.id}|${[...modifierIds].sort().join(',')}|${note.trim()}`
    setCart((c) => {
      const found = c.find((l) => l.key === key)
      if (found) return c.map((l) => (l.key === key ? { ...l, qty: Math.min(99, l.qty + qty) } : l))
      return [...c, { key, itemId: item.id, name: item.name, qty, unit, modifierIds, modifierNames: mods.map((m) => m.name), note: note.trim() }]
    })
    flash(`Added ${qty} × ${item.name}`)
  }, [groupsFor, flash])

  const clear = () => {
    setCart([])
    try { localStorage.removeItem(storageKey) } catch { /* ignore */ }
  }

  return {
    cart, setCart, clear, addLine, groupsFor, toast, flash,
    qtyOf: (itemId: string) => cart.filter((l) => l.itemId === itemId).reduce((s, l) => s + l.qty, 0),
    count: cart.reduce((s, l) => s + l.qty, 0),
    total: Math.round(cart.reduce((s, l) => s + l.unit * l.qty, 0) * 100) / 100,
  }
}
