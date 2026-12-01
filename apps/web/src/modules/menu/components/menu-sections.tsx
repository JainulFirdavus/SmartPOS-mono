'use client'

import type { ReactNode } from 'react'
import type { MenuDish, OrderMenu, Selected } from '../menu.types'
import type { MenuCategory } from '../types'
import { DishRow } from './dish-row'
import type { Money } from './price'

type Props = {
  menu: OrderMenu
  categories: MenuCategory[]
  query: string
  search: string
  onClearSearch: () => void
  sideNav?: ReactNode
  money: Money
  onOpen: (s: Selected) => void
  addButton: (item: MenuDish, category: MenuCategory) => ReactNode
}

/** The full menu: every category with its dishes, or search results, or "no dishes match". */
export function MenuSections({ menu, categories, query, search, onClearSearch, sideNav, money, onOpen, addButton }: Props) {
  const layout = menu.dishLayout || 'LIST'
  const columns = menu.dishGridColumns === 3 ? 3 : 2
  const listClass = `mb-dish-list mb-layout-${layout.toLowerCase()} ${layout === 'GRID' ? `mb-grid-${columns}` : ''}`
  const resultCount = categories.reduce((count, category) => count + category.items.length, 0)
  return (
    <section className={`mb-menu ${sideNav ? 'mb-menu-panel' : ''}`} aria-labelledby="mb-menu-title">
      <div className="mb-menu-head">
        <span>{query ? 'Search results' : 'Made fresh for you'}</span>
        <h2 id="mb-menu-title">{query ? `${resultCount} ${resultCount === 1 ? 'dish' : 'dishes'} found` : 'Full menu'}</h2>
      </div>
      {categories.length ? (
        <div className={sideNav ? 'mb-side-layout' : 'mb-categories'}>
          {sideNav}
          <div className="mb-category-stack">
            {categories.map((category) => (
              <section className="mb-category" id={`cat-${category.id}`} key={category.id} aria-labelledby={`cat-title-${category.id}`}>
                <div className="mb-category-head">
                  <div><h3 id={`cat-title-${category.id}`}>{category.name}</h3>{category.description && <p>{category.description}</p>}</div>
                  <span>{category.items.length}</span>
                </div>
                <div className={listClass}>
                  {category.items.map((item) => <DishRow key={item.id} item={item} category={category} layout={layout} money={money} onOpen={() => onOpen({ item, category })} addButton={addButton(item, category)} />)}
                </div>
              </section>
            ))}
          </div>
        </div>
      ) : (
        <div className="mb-empty"><span aria-hidden="true">🔍</span><strong>No dishes match “{search}”</strong><p>Try another dish name, category or tag.</p><button type="button" onClick={onClearSearch}>Clear search</button></div>
      )}
    </section>
  )
}
