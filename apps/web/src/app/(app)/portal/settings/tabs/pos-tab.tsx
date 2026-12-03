'use client'

import { useCallback, useRef, useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { Card, CardHeader, Field, IconButton, Segmented, Spinner, Textarea, Toggle, useUI } from '@/components/ui'
import { useData } from '@/hooks'
import { cx } from '@/lib/format'
import { api } from '@/services/api'
import { catalogEndpoints } from '@/services/endpoints'
import { CategoryColor } from '../../menu/components/category-color'
import type { MenuData } from '../../menu/menu-editor.types'
import { useAdmin, useAdminEvents } from '../../session'
import { type SettingsTabProps } from '../settings.config'
import { CustomPresetsEditor } from '../custom-presets'

/** How the POS screen lays out the menu and the cart, plus the customer display message. */
export function PosTab({ s, set, setIn, onOpenAppearance }: SettingsTabProps & { onOpenAppearance: () => void }) {
  const l = s.posLayout
  const names = l.view === 'names'
  return (
    <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="POS look" subtitle="Applied live on every POS" />
          <div className="grid gap-4">
            <p className="text-sm text-muted">Colours and Aurora / Classic style for the POS are in <button type="button" className="font-bold text-primary" onClick={onOpenAppearance}>Appearance</button>.</p>
            <Field label="Product view" hint={names ? 'Dish names only, every category in one scroll, in the order below.' : undefined}>
              <Segmented value={l.view} onChange={(v) => setIn('posLayout', 'view', v)} options={[{ value: 'grid', label: 'Grid' }, { value: 'list', label: 'List' }, { value: 'names', label: 'Name grid' }]} />
            </Field>
            <Field label="Product size"><Segmented value={l.tileSize} onChange={(v) => setIn('posLayout', 'tileSize', v)} options={[{ value: 'sm', label: 'Small' }, { value: 'md', label: 'Medium' }, { value: 'lg', label: 'Large' }, { value: 'xl', label: 'Extra large' }]} /></Field>
            <Field label="Category menu position"><Segmented value={l.menuPosition ?? 'left'} onChange={(v) => setIn('posLayout', 'menuPosition', v)} options={[{ value: 'left', label: 'Side' }, { value: 'top', label: 'Top' }, { value: 'bottom', label: 'Bottom' }]} /></Field>
            <Field label="Category menu size"><Segmented value={l.menuSize ?? 'md'} onChange={(v) => setIn('posLayout', 'menuSize', v)} options={[{ value: 'sm', label: 'Small' }, { value: 'md', label: 'Medium' }, { value: 'lg', label: 'Large' }]} /></Field>
            <Field label="Order panel width"><Segmented value={l.cartWidth ?? 'md'} onChange={(v) => setIn('posLayout', 'cartWidth', v)} options={[{ value: 'sm', label: 'Narrow' }, { value: 'md', label: 'Normal' }, { value: 'lg', label: 'Wide' }]} /></Field>
            {!names && <Toggle checked={l.showImages} onChange={(v) => setIn('posLayout', 'showImages', v)} label="Show dish photos" />}
            <Toggle checked={l.showStock} onChange={(v) => setIn('posLayout', 'showStock', v)} label="Show stock left" />
            <Field label="On-screen keyboard" hint="For touch screens with no keyboard plugged in. Number boxes get a number pad, phone boxes a phone pad. Each POS can override this in its Register menu.">
              <Segmented value={l.keyboard ?? 'off'} onChange={(v) => setIn('posLayout', 'keyboard', v)} options={[{ value: 'off', label: 'Off' }, { value: 'touch', label: 'Touch screens' }, { value: 'on', label: 'Always' }]} />
            </Field>
            {(l.keyboard ?? 'off') !== 'off' && <Field label="Keyboard key size"><Segmented value={l.keyboardSize ?? 'md'} onChange={(v) => setIn('posLayout', 'keyboardSize', v)} options={[{ value: 'sm', label: 'Small' }, { value: 'md', label: 'Medium' }, { value: 'lg', label: 'Large' }]} /></Field>}
            <Field label="New orders start as"><Segmented value={s.defaultOrderType} onChange={(v) => set('defaultOrderType', v)} options={[{ value: 'dine_in', label: 'Dine-in' }, { value: 'takeaway', label: 'Takeaway' }]} /></Field>
          </div>
        </Card>

        {names && (
          <Card><CardHeader title="Name grid" subtitle="Dish names only, grouped by category" />
            <div className="grid gap-4">
              <Field label="Tiles per row" hint="Auto fits as many as the screen allows, using the product size above.">
                <Segmented value={String(l.namesColumns ?? 0)} onChange={(v) => setIn('posLayout', 'namesColumns', Number(v))}
                  options={[{ value: '0', label: 'Auto' }, ...[3, 4, 5, 6, 8].map((n) => ({ value: String(n), label: String(n) }))]} />
              </Field>
              <Field label="Name text"><Segmented value={l.namesFont ?? 'bold'} onChange={(v) => setIn('posLayout', 'namesFont', v)} options={[{ value: 'normal', label: 'Normal' }, { value: 'bold', label: 'Bold' }]} /></Field>
              <Toggle checked={(l.namesColor ?? 'category') === 'category'} onChange={(v) => setIn('posLayout', 'namesColor', v ? 'category' : 'none')} label="Colour tiles by category" description="Set each category's colour in Category order below, or in Menu & dishes" />
              <Toggle checked={l.namesHeaders ?? true} onChange={(v) => setIn('posLayout', 'namesHeaders', v)} label="Category headings" description="A title above each group that stays at the top while you scroll" />
              <Toggle checked={!!l.namesShowPrice} onChange={(v) => setIn('posLayout', 'namesShowPrice', v)} label="Show price under the name" />
            </div>
          </Card>
        )}

        <Card><CardHeader title="Custom item quick picks" subtitle="Buttons in the POS Custom item popup, in this order" />
          <CustomPresetsEditor value={s.customPresets} onChange={(v) => set('customPresets', v)} currency={s.currency} />
        </Card>

        <CategoryOrder />

        <Card><CardHeader title="Customer display" subtitle="The second screen facing the customer" />
          <Field label="Scrolling message"><Textarea value={s.ticker} onChange={(e) => set('ticker', e.target.value)} placeholder="Free Wi-Fi: Mamu-Guest · Thank you for dining with us!" /></Field>
        </Card>
      </div>
  )
}

/**
 * Category order and colour. Saved straight away (not with the Save button): the POS, QR menu and kiosk
 * all list categories in this order, and the Name grid tints tiles with the colour.
 */
function CategoryOrder() {
  const { token } = useAdmin()
  const { toast } = useUI()
  const { data, reload } = useData<MenuData>(catalogEndpoints.adminMenu, token)
  useAdminEvents(['menu.changed'], useCallback(() => void reload(), [reload]))
  const [busy, setBusy] = useState(false)
  const [picked, setPicked] = useState<Record<string, string>>({})
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const cats = (data?.categories ?? []).filter((c) => c.id !== 'uncategorised')

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
      await reload()
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }
  const move = (i: number, d: number) => {
    const ids = cats.map((c) => c.id)
    const j = i + d
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    void run(() => api(catalogEndpoints.reorderCategories, { body: { ids }, token }))
  }
  // Shown at once, saved after a short pause (the full colour picker sends a change on every drag).
  const recolor = (id: string, color: string) => {
    setPicked((p) => ({ ...p, [id]: color }))
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void api(catalogEndpoints.category(id), { method: 'PUT', body: { color }, token }).catch((e: Error) => toast(e.message, 'error')), 400)
  }

  return (
    <Card padded={false} className="lg:col-span-2">
      <div className="border-b border-line px-5 py-4">
        <CardHeader title="Category order" subtitle="Top to bottom on the POS, QR menu and kiosk. Saved as you change it." />
      </div>
      {!data ? <Spinner /> : (
        <ul className={cx('divide-y divide-line', busy && 'pointer-events-none opacity-60')}>
          {cats.map((c, i) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
              <span className="w-6 text-right text-xs font-bold text-faint tabular">{i + 1}</span>
              <span className="text-lg">{c.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className={cx('block truncate text-sm font-semibold', !c.isVisible && 'text-muted line-through')}>{c.name}</span>
                <span className="text-xs text-muted">{c.items.length} dishes</span>
              </span>
              <CategoryColor size="sm" value={picked[c.id] ?? c.color ?? '#f97316'} onChange={(color) => recolor(c.id, color)} />
              <span className="flex">
                <IconButton label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></IconButton>
                <IconButton label="Move down" disabled={i === cats.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></IconButton>
              </span>
            </li>
          ))}
          {!cats.length && <li className="p-5 text-sm text-muted">No categories yet. Add them in Menu &amp; dishes.</li>}
        </ul>
      )}
    </Card>
  )
}
