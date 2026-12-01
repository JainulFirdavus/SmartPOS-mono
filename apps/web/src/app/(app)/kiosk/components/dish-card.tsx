'use client'

import type { KioskLayout } from '@rp/shared/features'
import { cx } from '@/lib/format'
import type { KioskDish } from '../kiosk.types'
import { discountedPrice } from '../kiosk.utils'
import { DishBadges } from './dish-badges'

type Props = { dish: KioskDish; layout: KioskLayout; money: (n: number) => string; onOpen: (dish: KioskDish) => void }

/** A dish in the menu grid: photo (wide, square or none), name, description, price; greyed out when sold out. */
export function DishCard({ dish: i, layout, money, onOpen }: Props) {
  const aspect = layout.cardImage === 'square' ? 'aspect-square' : 'aspect-[4/3]'
  return (
    <button disabled={!i.isAvailable} onClick={() => onOpen(i)} className={cx('relative flex overflow-hidden rounded-[var(--k-r)] border border-line bg-surface text-left shadow-card transition active:scale-[.97] disabled:opacity-40', layout.cardImage === 'none' ? 'flex-row items-center' : 'flex-col')}>
      {layout.cardImage !== 'none' && (i.imageUrl ? <img src={i.imageUrl} alt="" className={cx('w-full object-cover', aspect)} /> : <div className={cx('grid w-full place-items-center bg-surface-2 text-6xl', aspect)}>{i.emoji}</div>)}
      {layout.cardImage === 'none' && <span className="grid size-16 shrink-0 place-items-center pl-3 text-4xl">{i.emoji}</span>}
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <span className="text-lg font-bold leading-tight">{i.name}</span>
        {layout.cardDescription && i.description && <span className="mt-1 line-clamp-2 text-sm text-muted">{i.description}</span>}
        <span className="mt-auto pt-2 font-display text-xl font-extrabold text-primary">{money(discountedPrice(i.price, i.discountPercent))}</span>
      </div>
      {!i.isAvailable && <span className="absolute inset-x-0 top-1/3 text-center text-xl font-extrabold uppercase text-danger">Sold out</span>}
      <DishBadges item={i} />
    </button>
  )
}
