'use client'

import { useState } from 'react'
import { Button, Field, Input, Modal, Select, Textarea, Toggle, useUI } from '@/components/ui'
import { ImageField } from '@/components/image-field'
import { api } from '@/services/api'
import { useData } from '@/hooks'
import { cx } from '@/lib/format'
import { useAdmin } from '../../session'
import { kdsSettings, kdsStation } from '@rp/shared/features'
import { catalogEndpoints, ordersEndpoints } from '@/services/endpoints'
import type { Category, Dish, MenuData } from '../menu-editor.types'

export function DishModal({ dish, categories, groups, onClose, onSaved }: { dish: Partial<Dish>; categories: Category[]; groups: MenuData['modifierGroups']; onClose: () => void; onSaved: () => void }) {
  const { token, has } = useAdmin()
  const { data: settings } = useData<{ kds?: any }>(ordersEndpoints.settings, token)
  const stations = kdsSettings(settings?.kds).stations
  const { toast } = useUI()
  const [f, setF] = useState<Partial<Dish>>({ ...dish })
  const [tags, setTags] = useState((dish.tags ?? []).join(', '))
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof Dish>(k: K, v: Dish[K]) => setF((x) => ({ ...x, [k]: v }))
  const save = async () => {
    setBusy(true)
    try {
      const body = {
        categoryId: f.categoryId || null, name: f.name, description: f.description || null, price: Number(f.price) || 0, priceMax: f.priceMax ? Number(f.priceMax) : null, priceUnit: f.priceUnit, cost: Number(f.cost) || 0,
        sku: f.sku || null, imageUrl: f.imageUrl || null, emoji: f.emoji || '🍽️', tags: tags.split(',').map((t) => t.trim()).filter(Boolean), isAvailable: f.isAvailable ?? true, isChefSpecial: !!f.isChefSpecial, isSpicy: !!f.isSpicy,
        isPopular: !!f.isPopular, isVegetarian: !!f.isVegetarian, discountPercent: f.discountPercent ? Number(f.discountPercent) : null, channels: f.channels, station: f.station || 'kitchen', trackStock: !!f.trackStock,
        stock: Number(f.stock) || 0, lowStock: Number(f.lowStock ?? 5), modifierGroupIds: f.modifierGroupIds ?? [],
      }
      await api(f.id ? catalogEndpoints.item(f.id) : catalogEndpoints.items, { method: f.id ? 'PUT' : 'POST', body, token })
      toast(f.id ? 'Dish saved' : 'Dish added')
      onSaved()
    } catch (e) {
      toast((e as Error).message, 'error')
      setBusy(false)
    }
  }
  const toggleIn = (k: 'channels' | 'modifierGroupIds', v: string) => setF((x) => ({ ...x, [k]: (x[k] ?? []).includes(v) ? (x[k] ?? []).filter((y) => y !== v) : [...(x[k] ?? []), v] }))

  return (
    <Modal open onClose={onClose} size="xl" title={f.id ? `Edit ${dish.name}` : 'New dish'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!f.name?.trim() || f.price === undefined || f.price === null || (f.price as unknown) === ''} onClick={save}>Save dish</Button></>}>
      <div className="grid gap-6 md:grid-cols-[1fr_260px]">
        <div className="grid content-start gap-4">
          <div className="grid grid-cols-[72px_1fr] gap-3">
            <Field label="Icon"><Input value={f.emoji ?? ''} maxLength={4} className="text-center text-xl" onChange={(e) => set('emoji', e.target.value)} /></Field>
            <Field label="Dish name"><Input value={f.name ?? ''} autoFocus onChange={(e) => set('name', e.target.value)} /></Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category"><Select value={f.categoryId ?? ''} onChange={(e) => set('categoryId', e.target.value || null)}><option value="">— None —</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}</Select></Field>
            <Field label="Kitchen station" hint={<>Which kitchen screen tab shows it · <a href="/portal/settings?tab=kds" className="font-semibold text-primary hover:underline">Manage stations</a></>}>
              <div className="flex items-center gap-2">
                <span className="size-4 shrink-0 rounded-full" style={{ background: kdsStation(settings?.kds, f.station ?? 'kitchen').color }} />
                <Select value={f.station ?? 'kitchen'} onChange={(e) => set('station', e.target.value)}>
                  {stations.map((st) => <option key={st.key} value={st.key}>{st.name}</option>)}
                  {f.station && !stations.some((st) => st.key === f.station) && <option value={f.station}>{kdsStation(settings?.kds, f.station).name} (removed)</option>}
                </Select>
              </div>
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <Field label="Price"><Input type="number" step="0.01" min="0" value={f.price ?? ''} onChange={(e) => set('price', e.target.value as never)} /></Field>
            <Field label="Up to" hint="For size ranges"><Input type="number" step="0.01" min="0" value={f.priceMax ?? ''} onChange={(e) => set('priceMax', (e.target.value || null) as never)} /></Field>
            <Field label="Per"><Select value={f.priceUnit ?? 'ITEM'} onChange={(e) => set('priceUnit', e.target.value as Dish['priceUnit'])}><option value="ITEM">Item</option><option value="SET">Set</option><option value="PIECE">Piece</option></Select></Field>
            <Field label="Discount %"><Input type="number" min="0" max="100" value={f.discountPercent ?? ''} onChange={(e) => set('discountPercent', (e.target.value || null) as never)} /></Field>
          </div>
          <Field label="Description"><Textarea value={f.description ?? ''} maxLength={500} onChange={(e) => set('description', e.target.value)} placeholder="What makes it special?" /></Field>
          <Field label="Tags" hint="Comma separated, e.g. halal, bestseller"><Input value={tags} onChange={(e) => setTags(e.target.value)} /></Field>
          <div className="grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-2">
            <Toggle checked={!!f.isPopular} onChange={(v) => set('isPopular', v)} label="★ Popular" />
            <Toggle checked={!!f.isChefSpecial} onChange={(v) => set('isChefSpecial', v)} label="Chef special" />
            <Toggle checked={!!f.isSpicy} onChange={(v) => set('isSpicy', v)} label="🌶 Spicy" />
            <Toggle checked={!!f.isVegetarian} onChange={(v) => set('isVegetarian', v)} label="Vegetarian" />
          </div>
          <div>
            <div className="mb-2 text-sm font-semibold">Options & add-ons</div>
            {groups.length ? <div className="flex flex-wrap gap-2">{groups.map((g) => <button key={g.id} type="button" onClick={() => toggleIn('modifierGroupIds', g.id)} className={cx('rounded-xl border px-3 py-2 text-sm font-semibold transition', f.modifierGroupIds?.includes(g.id) ? 'border-primary bg-primary-soft text-primary-deep' : 'border-line hover:bg-surface-2')}>{g.name}<span className="ml-1 text-xs text-muted">({g.modifiers.length})</span></button>)}</div> : <p className="text-sm text-muted">Create option groups (spice level, size, add-ons) under “Options & add-ons”.</p>}
          </div>
        </div>
        <div className="grid content-start gap-4">
          <ImageField token={token} value={f.imageUrl} onChange={(url) => set('imageUrl', url)} />
          <div>
            <div className="mb-2 text-sm font-semibold">Sell on</div>
            <div className="grid gap-2">{[['POS', 'POS & mobile POS'], ['QR', 'QR menu ordering'], ['KIOSK', 'Self-ordering kiosk']].map(([k, l]) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--primary)]" checked={f.channels?.includes(k) ?? false} onChange={() => toggleIn('channels', k)} />{l}</label>)}</div>
          </div>
          <Toggle checked={f.isAvailable ?? true} onChange={(v) => set('isAvailable', v)} label="Available now" description="Turn off when sold out" />
          <div className="grid gap-3 rounded-2xl border border-line p-4">
            <Toggle checked={!!f.trackStock} onChange={(v) => set('trackStock', v)} label="Track stock" description={has('inventory') ? 'Sold out automatically at 0' : 'Basic stock count'} />
            {f.trackStock && <div className="grid grid-cols-2 gap-3"><Field label="In stock"><Input type="number" value={f.stock ?? 0} onChange={(e) => set('stock', e.target.value as never)} /></Field><Field label="Low at"><Input type="number" value={f.lowStock ?? 5} onChange={(e) => set('lowStock', e.target.value as never)} /></Field></div>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Cost" hint="For profit reports"><Input type="number" step="0.01" min="0" value={f.cost ?? ''} onChange={(e) => set('cost', e.target.value as never)} /></Field>
            <Field label="SKU"><Input value={f.sku ?? ''} onChange={(e) => set('sku', e.target.value)} /></Field>
          </div>
        </div>
      </div>
    </Modal>
  )
}
