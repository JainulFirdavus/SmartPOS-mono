'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2, UtensilsCrossed } from 'lucide-react'
import { Badge, Button, Card, EmptyState, IconButton, Input, PageHeader, Spinner, Table, Toggle, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { useData } from '@/hooks'
import { cx, money } from '@/lib/format'
import { useAdmin, useAdminEvents } from '../session'
import { catalogEndpoints } from '@/services/endpoints'
import type { Category, Dish, MenuData } from './menu-editor.types'
import { CategoryModal } from './components/category-modal'
import { DishModal } from './components/dish-modal'

export default function MenuEditor() {
  const { token, currency } = useAdmin()
  const { toast, confirm } = useUI()
  const { data, loading, reload } = useData<MenuData>(catalogEndpoints.adminMenu, token)
  useAdminEvents(['menu.changed'], useCallback(() => void reload(), [reload]))
  const [active, setActive] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [dish, setDish] = useState<Partial<Dish> | null>(null)
  const [cat, setCat] = useState<Partial<Category> | null>(null)

  const cats = useMemo(() => (data?.categories ?? []).filter((c) => c.id !== 'uncategorised' || c.items.length), [data])
  useEffect(() => { if (!active && cats[0]) setActive(cats[0].id) }, [cats, active])
  const current = cats.find((c) => c.id === active)
  const query = q.trim().toLowerCase()
  const items = query ? cats.flatMap((c) => c.items).filter((i) => i.name.toLowerCase().includes(query) || i.sku?.toLowerCase().includes(query)) : current?.items ?? []

  const call = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn()
      if (ok) toast(ok)
      await reload()
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }
  const moveCat = (i: number, d: number) => {
    const ids = cats.filter((c) => c.id !== 'uncategorised').map((c) => c.id)
    const j = i + d
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    void call(() => api(catalogEndpoints.reorderCategories, { body: { ids }, token }))
  }
  /** Dish order inside the open category (the POS and QR menu follow it). */
  const moveDish = (i: number, d: number) => {
    const ids = items.map((x) => x.id)
    const j = i + d
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    void call(() => api(catalogEndpoints.reorderItems, { body: { ids }, token }))
  }
  const canMoveDish = !query && current?.id !== 'uncategorised'

  return (
    <>
      <PageHeader title="Menu & dishes" subtitle="One menu for the POS, QR ordering and kiosk. Changes appear on every screen instantly."
        actions={<><Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => setCat({ name: '', emoji: '🍽️', isVisible: true })}>Category</Button><Button icon={<Plus className="size-4" />} onClick={() => setDish({ categoryId: current?.id !== 'uncategorised' ? current?.id : null, priceUnit: 'ITEM', channels: ['POS', 'QR', 'KIOSK'], station: 'kitchen', isAvailable: true, emoji: current?.emoji ?? '🍽️', tags: [], modifierGroupIds: [] })}>Dish</Button></>} />
      {loading && !data ? <Spinner /> : (
        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          <Card padded={false} className="h-fit overflow-hidden">
            <div className="border-b border-line px-4 py-3 text-sm font-bold">Categories <span className="text-muted">({cats.length})</span></div>
            <ul className="max-h-[70vh] overflow-y-auto scroll-thin">
              {cats.map((c, i) => (
                <li key={c.id} className={cx('group flex items-center gap-2 border-b border-line px-3 py-2 last:border-0', active === c.id && !query && 'bg-primary-soft')}>
                  <button className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={() => { setActive(c.id); setQ('') }}>
                    <span className="relative text-xl">{c.emoji}<span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-surface" style={{ background: c.color }} /></span>
                    <span className="min-w-0 flex-1"><span className={cx('block truncate text-sm font-semibold', !c.isVisible && 'text-muted line-through')}>{c.name}</span><span className="text-xs text-muted">{c.items.length} dishes</span></span>
                  </button>
                  {c.id !== 'uncategorised' && <div className="flex">
                    <IconButton label="Move up" className="size-7" disabled={i === 0} onClick={() => moveCat(i, -1)}><ArrowUp className="size-3.5" /></IconButton>
                    <IconButton label="Move down" className="size-7" disabled={i >= cats.filter((x) => x.id !== 'uncategorised').length - 1} onClick={() => moveCat(i, 1)}><ArrowDown className="size-3.5" /></IconButton>
                    <IconButton label="Edit" className="size-7" onClick={() => setCat(c)}><Pencil className="size-3.5" /></IconButton>
                  </div>}
                </li>
              ))}
              {!cats.length && <li className="p-4 text-sm text-muted">No categories yet.</li>}
            </ul>
          </Card>

          <Card padded={false}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
              <div>
                <div className="font-display text-lg font-bold">{query ? `Search: “${q}”` : current ? <>{current.emoji} {current.name}</> : 'Dishes'}</div>
                <div className="text-xs text-muted">{items.length} dishes</div>
              </div>
              <div className="relative w-full sm:w-72"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" /><Input className="pl-9" placeholder="Search all dishes or SKU" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            </div>
            {items.length ? (
              <Table head={['Dish', 'Price', 'Sold on', 'Stock', 'Available', '']}>
                {items.map((d, di) => (
                  <tr key={d.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-2 text-xl">{d.imageUrl ? <img src={d.imageUrl} alt="" className="size-full object-cover" /> : d.emoji}</span>
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{d.name}</div>
                          <div className="mt-0.5 flex flex-wrap gap-1">
                            {d.isPopular && <Badge tone="warning" className="!py-0">★ Popular</Badge>}
                            {d.isChefSpecial && <Badge tone="primary" className="!py-0">Chef</Badge>}
                            {d.isSpicy && <Badge tone="danger" className="!py-0">🌶</Badge>}
                            {d.isVegetarian && <Badge tone="success" className="!py-0">Veg</Badge>}
                            {d.discountPercent ? <Badge tone="danger" className="!py-0">-{d.discountPercent}%</Badge> : null}
                            {d.modifierGroupIds.length > 0 && <Badge className="!py-0">{d.modifierGroupIds.length} options</Badge>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap font-semibold tabular">{money(d.price, currency)}{d.priceMax ? `–${d.priceMax.toFixed(2)}` : ''}{d.priceUnit !== 'ITEM' && <span className="text-xs text-muted"> / {d.priceUnit === 'SET' ? 'set' : 'pc'}</span>}</td>
                    <td><div className="flex gap-1">{['POS', 'QR', 'KIOSK'].map((ch) => <span key={ch} className={cx('rounded-md px-1.5 py-0.5 text-[10px] font-bold', d.channels.includes(ch) ? 'bg-primary-soft text-primary-deep' : 'bg-surface-2 text-faint line-through')}>{ch}</span>)}</div></td>
                    <td className="text-sm">{d.trackStock ? <span className={cx('font-semibold', d.stock <= d.lowStock && 'text-danger')}>{d.stock}</span> : <span className="text-muted">—</span>}</td>
                    <td><Toggle checked={d.isAvailable} onChange={(v) => void call(() => api(catalogEndpoints.item(d.id), { method: 'PUT', body: { isAvailable: v }, token }), v ? `${d.name} is back on the menu` : `${d.name} marked sold out`)} /></td>
                    <td className="text-right whitespace-nowrap">
                      {canMoveDish && <>
                        <IconButton label="Move up" disabled={di === 0} onClick={() => moveDish(di, -1)}><ArrowUp className="size-4" /></IconButton>
                        <IconButton label="Move down" disabled={di === items.length - 1} onClick={() => moveDish(di, 1)}><ArrowDown className="size-4" /></IconButton>
                      </>}
                      <IconButton label="Edit" onClick={() => setDish(d)}><Pencil className="size-4" /></IconButton>
                      <IconButton label="Delete" className="hover:!text-danger" onClick={async () => { if (await confirm({ title: `Delete ${d.name}?`, message: 'It disappears from the POS, QR menu and kiosk. Past invoices keep it.', confirmLabel: 'Delete', danger: true })) void call(() => api(catalogEndpoints.item(d.id), { method: 'DELETE', token }), 'Dish deleted') }}><Trash2 className="size-4" /></IconButton>
                    </td>
                  </tr>
                ))}
              </Table>
            ) : <EmptyState icon={<UtensilsCrossed className="size-6" />} title="No dishes here yet" action={<Button size="sm" onClick={() => setDish({ categoryId: current?.id, priceUnit: 'ITEM', channels: ['POS', 'QR', 'KIOSK'], station: 'kitchen', isAvailable: true, tags: [], modifierGroupIds: [] })}>Add a dish</Button>}>Add dishes with photos, prices and options.</EmptyState>}
          </Card>
        </div>
      )}
      {dish && <DishModal dish={dish} categories={cats.filter((c) => c.id !== 'uncategorised')} groups={data?.modifierGroups ?? []} onClose={() => setDish(null)} onSaved={() => { setDish(null); void reload() }} />}
      {cat && <CategoryModal cat={cat} onClose={() => setCat(null)} onSaved={() => { setCat(null); void reload() }} />}
    </>
  )
}
