import type { Metadata } from 'next'
import MenuExperience from '@/modules/menu/MenuExperience'
import type { OrderMenu } from '@/modules/menu/menu.types'
import { serverApi } from '@/services/api/server'
import Unavailable from '../../../../unavailable'
import { catalogEndpoints, ordersEndpoints } from '@/services/endpoints'

type Props = { params: Promise<{ slug: string; token: string }> }
type TableResponse = { table: { id: string; name: string }; restaurant: { slug: string; name: string }; ordering: { enabled: boolean; requireName: boolean; allowTakeaway: boolean; crm: boolean } }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const r = await serverApi<OrderMenu>(catalogEndpoints.publicMenu(slug))
  return { title: r.ok ? `Order — ${r.data.name}` : 'Order' }
}

/** QR table ordering: MenuLister's menu with cart and checkout. */
export default async function TableOrderPage({ params }: Props) {
  const { slug, token } = await params
  const [menu, table] = await Promise.all([serverApi<OrderMenu>(catalogEndpoints.publicMenu(slug)), serverApi<TableResponse>(ordersEndpoints.publicTable(token))])
  if (!menu.ok) return <Unavailable title="Menu unavailable" message={menu.error} />
  if (!table.ok || table.data.restaurant.slug !== slug) return <Unavailable title="QR code not valid" message={table.ok ? 'This QR code belongs to another restaurant.' : table.error} />
  const t = table.data
  return <MenuExperience menu={menu.data} table={{ token, name: t.table.name, requireName: t.ordering.requireName, allowTakeaway: t.ordering.allowTakeaway, enabled: t.ordering.enabled, crm: t.ordering.crm }} />
}
