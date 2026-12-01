'use client'

import type { ReactNode } from 'react'
import type { MenuDish } from '../menu.types'
import { pricing } from '../menu.utils'
import type { MenuCategory } from '../types'
import { DishBadges, DishImage } from './dish-parts'
import { FlagIcons } from './icons'
import { PriceText, spokenPrice, type Money } from './price'

type Props = { item: MenuDish; category: MenuCategory; layout: 'LIST' | 'GRID' | 'COMPACT'; money: Money; onOpen: () => void; addButton: ReactNode }

/** One dish in the full menu, laid out as a list row, a grid card or a compact line. */
export function DishRow({ item, category, layout, money, onOpen, addButton }: Props) {
  const { discount } = pricing(item)
  return (
    <button type="button" className={`mb-dish ${item.isAvailable === false ? 'is-soldout' : ''}`} onClick={onOpen} aria-label={`${item.name}, ${spokenPrice(item, money)}. View details`}>
      {layout !== 'LIST' && <DishImage item={item} category={category} />}
      <span className="mb-dish-copy">
        {layout === 'COMPACT'
          ? <span className="mb-dish-name-row"><strong className="mb-dish-name">{item.name}</strong><FlagIcons item={item} /></span>
          : <strong className="mb-dish-name">{item.name}</strong>}
        {layout !== 'COMPACT' && <DishBadges item={item} limit={layout === 'GRID' ? 1 : 3} />}
        {item.description && layout !== 'GRID' && <span className="mb-dish-desc">{item.description}</span>}
        <span className={`mb-price ${discount ? 'is-sale' : ''}`}><PriceText item={item} money={money} />{item.isAvailable === false && <em>Sold out</em>}</span>
      </span>
      {layout === 'LIST' && <DishImage item={item} category={category} />}
      {addButton}
    </button>
  )
}
