'use client'

import type { CSSProperties } from 'react'
import { EmptyState } from '@/components/ui'
import { cx } from '@/lib/format'
import type { CartLine, MenuItem } from '../cart.types'
import { salePrice } from '../cart.utils'
import type { Category } from '../pos.types'

/** Settings → POS screen → Name grid options (posLayout). */
export type NameGridLayout = {
  tileSize?: string
  namesColumns?: number
  namesShowPrice?: boolean
  namesColor?: 'none' | 'category'
  namesHeaders?: boolean
  namesFont?: 'normal' | 'bold'
  showStock?: boolean
}

/** Tile height, text size and the narrowest tile when the columns fit the screen. */
const SIZE: Record<string, { tile: string; min: number }> = {
  sm: { tile: 'min-h-12 px-2 py-1.5 text-xs', min: 96 },
  md: { tile: 'min-h-16 px-2.5 py-2 text-sm', min: 120 },
  lg: { tile: 'min-h-20 px-3 py-2.5 text-base', min: 150 },
  xl: { tile: 'min-h-24 px-3.5 py-3 text-lg', min: 180 },
}

export const sectionId = (categoryId: string) => `pos-cat-${categoryId}`

type Props = {
  categories: Category[]
  cart: CartLine[]
  layout: NameGridLayout
  money: (n: number) => string
  onAdd: (item: MenuItem) => void
}

/**
 * "Name grid": every category in one scroll, in the order set in the portal, each as a block of name-only tiles.
 * Fast for counters that know the menu: no photos, no prices unless turned on.
 */
export function NameGrid({ categories, cart, layout, money, onAdd }: Props) {
  const shown = categories.filter((c) => c.items.length)
  if (!shown.length) return <EmptyState title="No dishes" />
  const size = SIZE[layout.tileSize ?? 'md'] ?? SIZE.md
  const columns = layout.namesColumns ?? 0
  const gridStyle: CSSProperties = { gridTemplateColumns: columns > 0 ? `repeat(${columns}, minmax(0, 1fr))` : `repeat(auto-fill, minmax(${size.min}px, 1fr))` }
  const tinted = (layout.namesColor ?? 'category') === 'category'
  const headers = layout.namesHeaders ?? true
  const qty = (id: string) => cart.reduce((n, l) => n + (l.itemId === id ? l.qty : 0), 0)

  return (
    <div className="grid gap-4 pb-2">
      {shown.map((c) => {
        const color = c.color || '#f97316'
        return (
          <section key={c.id} id={sectionId(c.id)} data-category={c.id} className="scroll-mt-1">
            {headers && (
              <h3 className="sticky top-0 z-10 -mx-1 mb-1.5 flex items-center gap-2 bg-bg/95 px-1 py-1.5 text-xs font-extrabold uppercase tracking-wider text-muted backdrop-blur">
                <span className="size-2.5 rounded-full" style={{ background: color }} />{c.name}<span className="font-semibold text-faint">{c.items.length}</span>
              </h3>
            )}
            <div className="grid gap-1.5" style={gridStyle}>
              {c.items.map((i) => {
                const inCart = qty(i.id)
                const tileStyle: CSSProperties | undefined = tinted
                  ? { background: `color-mix(in srgb, ${color} 16%, var(--surface))`, borderColor: `color-mix(in srgb, ${color} 45%, var(--line))` }
                  : undefined
                return (
                  <button key={i.id} onClick={() => onAdd(i)} style={tileStyle} title={i.name}
                    className={cx('no-select relative flex flex-col justify-center rounded-xl border border-line bg-surface text-left leading-tight transition active:scale-[.97]',
                      size.tile, (layout.namesFont ?? 'bold') === 'bold' ? 'font-bold' : 'font-medium', !i.isAvailable && 'opacity-40', inCart > 0 && 'ring-2 ring-primary')}>
                    <span className="line-clamp-3 break-words">{i.name}</span>
                    {(layout.namesShowPrice || (layout.showStock && i.trackStock)) && (
                      <span className="mt-0.5 flex items-center justify-between gap-1 text-[0.8em] font-semibold text-muted">
                        {layout.namesShowPrice ? <span className="tabular">{money(salePrice(i))}</span> : <span />}
                        {layout.showStock && i.trackStock && <span className={cx(i.stock < 5 && 'text-danger')}>{i.stock}</span>}
                      </span>
                    )}
                    {inCart > 0 && <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-primary text-[10px] font-bold text-on-primary shadow">{inCart}</span>}
                    {i.modifierGroupIds.length > 0 && <span className="absolute bottom-1 right-1.5 size-1.5 rounded-full bg-current opacity-40" title="Has options" />}
                    {!i.isAvailable && <span className="absolute inset-x-0 bottom-0.5 text-center text-[9px] font-extrabold uppercase text-danger">Sold out</span>}
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
