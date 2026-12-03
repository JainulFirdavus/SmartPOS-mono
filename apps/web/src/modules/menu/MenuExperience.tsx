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
  const ordering = !!table && table.enabled && !!menu.ordering?.qrOrdering
  return <MenuBrowseView menu={menu} table={ordering ? table : undefined} notice={orderNotice(menu, table, ordering)} />
}

/**
 * Tells the guest why there is no "+" / cart: the general menu link is view-only (orders need a table),
 * and a table link shows the menu only while QR ordering is off.
 */
function orderNotice(menu: OrderMenu, table: TableInfo | undefined, ordering: boolean) {
  if (ordering) return undefined
  if (table) return 'Ordering from the table is not available right now. Please order with our staff.'
  if (menu.ordering?.qrOrdering) return 'To order, scan the QR code on your table.'
  return undefined
}
