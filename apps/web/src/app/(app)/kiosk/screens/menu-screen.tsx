'use client'

import { X } from 'lucide-react'
import { cx } from '@/lib/format'
import { CartBar } from '../components/cart-bar'
import { CategoryNav } from '../components/category-nav'
import { DishCard } from '../components/dish-card'
import { OffersRow } from '../components/offers-row'
import { CARD_MIN } from '../kiosk.constants'
import type { KioskDish, Menu } from '../kiosk.types'
import type { KioskState } from '../use-kiosk'

/** Menu screen: header, categories, offers, the dish grid and the cart bar. */
export function MenuScreen({ k, menu }: { k: KioskState; menu: Menu }) {
  const { layout, current } = k
  const columns = layout.columns === 'auto' ? `repeat(auto-fill, minmax(min(100%, ${CARD_MIN[layout.cardSize]}rem), 1fr))` : `repeat(${layout.columns}, minmax(0, 1fr))`
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-20 shrink-0 items-center gap-4 border-b border-line bg-surface px-6">
        <button className="grid size-12 place-items-center rounded-2xl bg-surface-2" onClick={k.reset} aria-label="Start over"><X className="size-6" /></button>
        <div className="font-display text-2xl font-extrabold">{menu.restaurant.name}</div>
        <span className="ml-auto rounded-full bg-primary-soft px-4 py-2 font-bold text-primary-deep">{k.type === 'dine_in' ? '🍽 Eat here' : '🛍 Take away'}</span>
      </header>
      <div className={cx('flex min-h-0 flex-1', layout.categoryNav === 'top' && 'flex-col')}>
        <CategoryNav categories={menu.categories} selected={k.cat} onSelect={k.setCat} layout={layout} />
        <main className="min-w-0 flex-1 overflow-y-auto p-6 pb-36 scroll-thin">
          {layout.menuOffers && k.promos.length > 0 && <OffersRow promos={k.promos} onOpen={k.setOffer} />}
          <h2 className="mb-5 font-display text-3xl font-extrabold">{current?.emoji} {current?.name}</h2>
          <div className="grid gap-4" style={{ gridTemplateColumns: columns }}>
            {current?.items.map((i) => <DishCard key={i.id} dish={i as KioskDish} layout={layout} money={k.money} onOpen={k.setItem} />)}
          </div>
        </main>
      </div>
      {k.count > 0 && <CartBar count={k.count} total={k.money(k.total)} onReview={() => k.setStep('review')} />}
    </div>
  )
}
