import type { Metadata } from 'next'
import MenuExperience from '@/modules/menu/MenuExperience'
import type { OrderMenu } from '@/modules/menu/menu.types'
import { serverApi } from '@/services/api/server'
import Unavailable from '../../unavailable'
import { catalogEndpoints } from '@/services/endpoints'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const r = await serverApi<OrderMenu>(catalogEndpoints.publicMenu(slug))
  return r.ok ? { title: `${r.data.name} — Menu`, description: r.data.description ?? undefined } : { title: 'Menu' }
}

/** Read-only digital menu (MenuLister). */
export default async function MenuPage({ params }: Props) {
  const { slug } = await params
  const r = await serverApi<OrderMenu>(catalogEndpoints.publicMenu(slug))
  if (!r.ok) return <Unavailable title="Menu unavailable" message={r.error} />
  return <MenuExperience menu={r.data} />
}
