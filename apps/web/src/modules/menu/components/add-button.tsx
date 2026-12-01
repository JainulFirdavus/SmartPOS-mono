'use client'

import type { MenuDish } from '../menu.types'
import { PlusIcon } from './icons'

/** The round "+" on a dish (shows how many are in the cart). It sits inside the dish button, so it is a span. */
export function AddButton({ item, qty, onAdd }: { item: MenuDish; qty: number; onAdd: () => void }) {
  return (
    <span role="button" tabIndex={0} className={`mbo-add ${qty ? 'has-qty' : ''}`} aria-label={`Add ${item.name}`}
      onClick={(e) => { e.stopPropagation(); onAdd() }}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); onAdd() } }}>
      {qty ? <b>{qty}</b> : <PlusIcon />}
    </span>
  )
}
