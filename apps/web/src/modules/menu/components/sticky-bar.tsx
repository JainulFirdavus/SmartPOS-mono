'use client'

import type { ReactNode, RefObject } from 'react'
import type { OrderMenu } from '../menu.types'
import { CloseIcon, SearchIcon } from './icons'

type Props = { menu: OrderMenu; compact: boolean; search: string; onSearch: (value: string) => void; stickyRef: RefObject<HTMLDivElement | null>; chips?: ReactNode }

/** Bar that sticks to the top: restaurant name once scrolled, the search box, and the category chips (top layout). */
export function StickyBar({ menu, compact, search, onSearch, stickyRef, chips }: Props) {
  return (
    <div className={`mb-sticky ${compact ? 'is-compact' : ''}`} ref={stickyRef}>
      <div className="mb-sticky-brand" aria-hidden={!compact}>
        {menu.logoUrl ? <img src={menu.logoUrl} alt="" /> : <span>{menu.name.trim().charAt(0).toUpperCase() || '✦'}</span>}
        <strong>{menu.name}</strong>
      </div>
      <label className="mb-search">
        <SearchIcon />
        <input type="search" placeholder="Search dishes, categories, tags" aria-label="Search the menu" value={search} onChange={(event) => onSearch(event.target.value)} />
        {search && <button type="button" aria-label="Clear search" onClick={() => onSearch('')}><CloseIcon /></button>}
      </label>
      {chips}
    </div>
  )
}
