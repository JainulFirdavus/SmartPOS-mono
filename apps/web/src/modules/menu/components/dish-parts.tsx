'use client'

import type { MenuCategory, MenuItem } from '../types'
import { FLAG_TAGS, categorySymbol, pricing } from '../menu.utils'
import { ChefIcon } from './icons'

export function DishBadges({ item, limit }: { item: MenuItem; limit?: number }) {
  const badges = [
    item.isChefSpecial && <span className="mb-badge chef" key="chef" role="img" aria-label="Chef special" title="Chef special"><ChefIcon /></span>,
    item.isPopular && <span className="mb-badge popular" key="popular">★ Popular</span>,
    item.isSpicy && <span className="mb-badge spicy" key="spicy">🌶 Spicy</span>,
    item.isVegetarian && <span className="mb-badge veg" key="veg">● Vegetarian</span>,
    ...(item.tags || []).filter((tag) => !FLAG_TAGS.has(tag.trim().toLocaleLowerCase())).map((tag) => <span className="mb-badge tag" key={`tag-${tag}`}>{tag}</span>),
  ].filter(Boolean)
  if (!badges.length) return null
  const shown = limit ? badges.slice(0, limit) : badges
  const hidden = badges.length - shown.length
  return <div className="mb-badges">{shown}{hidden > 0 && <span className="mb-badge more">+{hidden}</span>}</div>
}

export function DishImage({ item, category, className = '' }: { item: MenuItem; category: MenuCategory; className?: string }) {
  const { discount } = pricing(item)
  return <div className={`mb-dish-media ${className}`}>
    {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" decoding="async" /> : <span className="mb-dish-placeholder" aria-hidden="true">{categorySymbol(category.name)}</span>}
    {discount > 0 && <span className="mb-dish-discount">-{discount}%</span>}
  </div>
}
