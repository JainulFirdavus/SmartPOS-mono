'use client'

import type { ReactNode } from 'react'
import type { MenuDish, OrderMenu, Selected } from '../menu.types'
import type { MenuCategory } from '../types'
import { DishImage } from './dish-parts'
import { ChefIcon } from './icons'
import { PriceText, type Money } from './price'

type Props = { menu: OrderMenu; featured: Selected[]; money: Money; onOpen: (s: Selected) => void; addButton: (item: MenuDish, category: MenuCategory) => ReactNode }

/** "Popular right now": chef specials and popular dishes as a sideways rail. */
export function FeaturedRail({ menu, featured, money, onOpen, addButton }: Props) {
  return (
    <section className={`mb-section mb-featured mb-feat-${(menu.featuredCardStyle || 'CARD').toLowerCase()} mb-feat-${(menu.featuredCardSize || 'MEDIUM').toLowerCase()}`} aria-labelledby="mb-featured-title">
      <div className="mb-section-head"><div><span>Guest favourites</span><h2 id="mb-featured-title">Popular right now</h2></div></div>
      <div className="mb-rail">
        {featured.map(({ item, category }) => (
          <button type="button" className="mb-feature-card" key={`f-${item.id}`} onClick={() => onOpen({ item, category })}>
            <DishImage item={item} category={category} />
            {item.isChefSpecial ? <span className="mb-feature-flag chef" role="img" aria-label="Chef special" title="Chef special"><ChefIcon /></span> : <span className="mb-feature-flag">★ Popular</span>}
            <span className="mb-feature-copy"><strong>{item.name}</strong><span className="mb-price"><PriceText item={item} money={money} /></span></span>
            {addButton(item, category)}
          </button>
        ))}
      </div>
    </section>
  )
}
