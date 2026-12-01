'use client'

import type { RefObject } from 'react'
import type { MenuCategory } from '../types'
import { categorySymbol } from '../menu.utils'

type Props = {
  categories: MenuCategory[]
  active: string | null
  onJump: (id: string) => void
  trackRef: RefObject<HTMLDivElement | null>
  /** rail: chips across the top or docked at the bottom; side: a column next to the dishes. */
  variant: 'rail' | 'side'
  circle: boolean
  images: boolean
  docked?: boolean
}

/** Category chips (MenuLister style): pill or circle, with or without pictures. */
export function CategoryChips({ categories, active, onJump, trackRef, variant, circle, images, docked }: Props) {
  const side = variant === 'side'
  const prefix = side ? 'mb-side' : 'mb-chip'
  const navClass = side
    ? `mb-side ${circle ? 'mb-side-circle' : ''} ${images ? '' : 'mb-side-text'}`
    : `mb-chips ${circle ? 'mb-chips-circle' : ''} ${images ? '' : 'mb-chips-text'} ${docked ? 'mb-chips-dock' : ''}`
  return (
    <nav className={navClass} aria-label="Menu categories">
      <div className={side ? 'mb-side-track' : 'mb-chip-track'} ref={trackRef}>
        {categories.map((category) => {
          const image = category.imageUrl || category.items.find((item) => item.imageUrl)?.imageUrl
          const on = active === category.id
          return (
            <button type="button" key={category.id} data-chip={category.id} className={`${side ? 'mb-side-item' : 'mb-chip'} ${on ? 'is-active' : ''}`} aria-current={on ? 'true' : undefined} onClick={() => onJump(category.id)}>
              {images && <span className={`${prefix}-icon`}>{image ? <img src={image} alt="" loading="lazy" /> : <span aria-hidden="true">{categorySymbol(category.name)}</span>}</span>}
              <span className={`${prefix}-label`}>{category.name}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
