'use client'

import { useEffect, useState } from 'react'
import { useRealtime } from '@/services/realtime'
import type { OrderMenu, TableInfo } from './menu.types'
import { MenuBrowseView } from './components/menu-browse-view'
import { API_PREFIX } from '@/config/api'
import { catalogEndpoints } from '@/services/endpoints'

/** Live menu: re-fetches when the restaurant edits its menu (realtime "menu.changed"). */
export default function MenuExperience({ menu: renderedMenu, table }: { menu: OrderMenu; table?: TableInfo }) {
  const [menu, setMenu] = useState(renderedMenu)
  useEffect(() => setMenu(renderedMenu), [renderedMenu])
  useRealtime(null, async (e) => {
    if (e.type !== 'menu.changed') return
    const res = await fetch(`${API_PREFIX}${catalogEndpoints.publicMenu(renderedMenu.slug)}`, { cache: 'no-store' })
    if (res.ok) setMenu(await res.json())
  }, { watch: { menu: renderedMenu.slug } })
  return <MenuBrowseView menu={menu} table={table && table.enabled && menu.ordering?.qrOrdering ? table : undefined} />
}
