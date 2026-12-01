'use client'

import { Card, CardHeader, Field, Segmented, Textarea, Toggle } from '@/components/ui'
import { type SettingsTabProps } from '../settings.config'

/** How the POS screen lays out the menu and the cart, plus the customer display message. */
export function PosTab({ s, set, setIn, onOpenAppearance }: SettingsTabProps & { onOpenAppearance: () => void }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="POS look" subtitle="Applied live on every POS" />
          <div className="grid gap-4">
            <p className="text-sm text-muted">Colours and Aurora / Classic style for the POS are in <button type="button" className="font-bold text-primary" onClick={onOpenAppearance}>Appearance</button>.</p>
            <Field label="Product view"><Segmented value={s.posLayout.view} onChange={(v) => setIn('posLayout', 'view', v)} options={[{ value: 'grid', label: 'Grid' }, { value: 'list', label: 'List' }]} /></Field>
            <Field label="Product size"><Segmented value={s.posLayout.tileSize} onChange={(v) => setIn('posLayout', 'tileSize', v)} options={[{ value: 'sm', label: 'Small' }, { value: 'md', label: 'Medium' }, { value: 'lg', label: 'Large' }, { value: 'xl', label: 'Extra large' }]} /></Field>
            <Field label="Category menu position"><Segmented value={s.posLayout.menuPosition ?? 'left'} onChange={(v) => setIn('posLayout', 'menuPosition', v)} options={[{ value: 'left', label: 'Side' }, { value: 'top', label: 'Top' }, { value: 'bottom', label: 'Bottom' }]} /></Field>
            <Field label="Category menu size"><Segmented value={s.posLayout.menuSize ?? 'md'} onChange={(v) => setIn('posLayout', 'menuSize', v)} options={[{ value: 'sm', label: 'Small' }, { value: 'md', label: 'Medium' }, { value: 'lg', label: 'Large' }]} /></Field>
            <Field label="Order panel width"><Segmented value={s.posLayout.cartWidth ?? 'md'} onChange={(v) => setIn('posLayout', 'cartWidth', v)} options={[{ value: 'sm', label: 'Narrow' }, { value: 'md', label: 'Normal' }, { value: 'lg', label: 'Wide' }]} /></Field>
            <Toggle checked={s.posLayout.showImages} onChange={(v) => setIn('posLayout', 'showImages', v)} label="Show dish photos" />
            <Toggle checked={s.posLayout.showStock} onChange={(v) => setIn('posLayout', 'showStock', v)} label="Show stock left" />
            <Field label="New orders start as"><Segmented value={s.defaultOrderType} onChange={(v) => set('defaultOrderType', v)} options={[{ value: 'dine_in', label: 'Dine-in' }, { value: 'takeaway', label: 'Takeaway' }]} /></Field>
          </div>
        </Card>
        <Card><CardHeader title="Customer display" subtitle="The second screen facing the customer" />
          <Field label="Scrolling message"><Textarea value={s.ticker} onChange={(e) => set('ticker', e.target.value)} placeholder="Free Wi-Fi: Mamu-Guest · Thank you for dining with us!" /></Field>
        </Card>
      </div>
  )
}
