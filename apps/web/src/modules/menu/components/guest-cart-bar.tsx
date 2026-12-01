'use client'

import { BagIcon } from './icons'

/** "View order" bar at the bottom while the cart has dishes. */
export function GuestCartBar({ count, total, onOpen }: { count: number; total: string; onOpen: () => void }) {
  return (
    <button type="button" className="mbo-cart-bar" onClick={onOpen}>
      <span className="mbo-cart-count"><BagIcon /><b>{count}</b></span>
      <span>View order</span>
      <strong>{total}</strong>
    </button>
  )
}
