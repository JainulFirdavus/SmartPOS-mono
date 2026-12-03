'use client'

import { Badge, EmptyState } from '@/components/ui'
import { cx } from '@/lib/format'
import type { CartLine, MenuItem } from '../cart.types'
import { salePrice } from '../cart.utils'
import { TILE } from '../pos.constants'

type Layout = { view?: 'grid' | 'list' | 'names'; tileSize?: string; showStock?: boolean; showImages?: boolean }
type Props = { items: MenuItem[]; cart: CartLine[]; layout: Layout; money: (n: number) => string; onAdd: (item: MenuItem) => void }

/** Dishes as tiles (four sizes) or a list. Tiles show how many are in the cart, "options", stock and "Sold out". */
export function ProductGrid({ items, cart, layout, money, onAdd }: Props) {
  if (!items.length) return <EmptyState title="No dishes" />
  if (layout.view === 'list') {
    return (
      <div className="grid gap-1.5">
        {items.map((i) => (
          <button key={i.id} onClick={() => onAdd(i)} className={cx('flex items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-2.5 text-left transition active:scale-[.99]', !i.isAvailable && 'opacity-40')}>
            <span className="text-2xl">{i.emoji}</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{i.name}</span>
            {layout.showStock && i.trackStock && <Badge tone={i.stock < 5 ? 'danger' : 'neutral'}>{i.stock}</Badge>}
            <span className="font-bold tabular text-primary">{money(salePrice(i))}</span>
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
      {items.map((i) => <ProductTile key={i.id} item={i} inCart={cart.filter((l) => l.itemId === i.id).reduce((s, l) => s + l.qty, 0)} layout={layout} money={money} onAdd={onAdd} />)}
    </div>
  )
}

function ProductTile({ item: i, inCart, layout, money, onAdd }: { item: MenuItem; inCart: number; layout: Layout; money: (n: number) => string; onAdd: (item: MenuItem) => void }) {
  return (
    <button onClick={() => onAdd(i)} className={cx('no-select relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface text-left shadow-card transition active:scale-[.97]', TILE[layout.tileSize ?? 'md'], !i.isAvailable && 'opacity-40')}>
      {layout.showImages && i.imageUrl ? <img src={i.imageUrl} alt="" className="h-20 w-full object-cover" /> : <div className="grid h-14 place-items-center bg-surface-2 text-3xl">{i.emoji}</div>}
      <div className="flex flex-1 flex-col p-2.5">
        <span className="line-clamp-2 font-semibold leading-tight">{i.name}</span>
        <span className="mt-auto flex items-end justify-between pt-1">
          <span className="font-bold tabular text-primary">{money(salePrice(i))}</span>
          {layout.showStock && i.trackStock && <span className={cx('text-[11px]', i.stock < 5 ? 'text-danger' : 'text-muted')}>{i.stock} left</span>}
        </span>
      </div>
      {inCart > 0 && <span className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-primary text-xs font-bold text-on-primary shadow">{inCart}</span>}
      {!i.isAvailable && <span className="absolute inset-x-0 top-6 text-center text-xs font-extrabold uppercase text-danger">Sold out</span>}
      {i.modifierGroupIds.length > 0 && <span className="absolute left-2 top-2 rounded-md bg-black/50 px-1.5 text-[10px] font-bold text-white">options</span>}
    </button>
  )
}
