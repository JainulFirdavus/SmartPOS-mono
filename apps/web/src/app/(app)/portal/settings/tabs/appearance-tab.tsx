'use client'

import { AppearanceEditor } from '@/components/appearance-editor'
import { DEFAULT_APPEARANCE, type Appearance } from '@/components/theme'
import { Card, CardHeader, Toggle } from '@/components/ui'
import { POS_PRESETS, type SettingsTabProps } from '../settings.config'

/** Look of the restaurant portal and the POS: Aurora or Classic, light or dark, accent colour, Classic POS presets, glass popups. */
export function AppearanceTab({ s, set, previewAppearance, previewGlass }: Pick<SettingsTabProps, 's' | 'set'> & { previewAppearance: (a: Appearance | null) => void; previewGlass: (on: boolean | null) => void }) {
  const look = { admin: { ...DEFAULT_APPEARANCE.admin, ...s.appearance?.admin }, pos: { ...DEFAULT_APPEARANCE.pos, ...s.appearance?.pos } }
  const setLook = (which: 'admin' | 'pos', a: Appearance) => {
    set('appearance', { ...s.appearance, ...look, [which]: a })
    if (which === 'admin') previewAppearance(a)
  }
  const glass = !!s.appearance?.glassPopups
  const setGlass = (on: boolean) => {
    set('appearance', { ...s.appearance, ...look, glassPopups: on })
    previewGlass(on)
  }
  return (
    <div className="grid gap-6">
      <Card><CardHeader title="Popups" subtitle="Dialogs and pop-up windows on the restaurant portal, every POS and the kiosk." />
        <Toggle checked={glass} onChange={setGlass} label="Glass popups" description="Frosted, see-through glass look. Turn off for solid popups." />
      </Card>
      <Card><CardHeader title="Restaurant portal" subtitle="How this restaurant portal looks for owners and managers. You see changes immediately; press Save to keep them. Each person can still flip light/dark for themselves from the sidebar." />
        <AppearanceEditor portal="admin" value={look.admin} onChange={(a) => setLook('admin', a)} />
      </Card>
      <Card><CardHeader title="POS (seller screen)" subtitle="Applied live on every POS and mobile POS of this restaurant." />
        <AppearanceEditor portal="pos" value={look.pos} onChange={(a) => setLook('pos', a)} extra={look.pos.style === 'classic' && (
          <div>
            <div className="mb-2 text-sm font-semibold">Classic colour preset</div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">{POS_PRESETS.map(([k, bg, ac]) => (
              <button key={k} type="button" onClick={() => set('posTheme', k)} className={`rounded-2xl border-2 p-2 text-left text-xs font-bold capitalize ${s.posTheme === k ? 'border-primary' : 'border-line'}`}><span className="mb-1.5 flex h-10 items-end rounded-xl p-1.5" style={{ background: bg }}><span className="h-3 w-8 rounded-full" style={{ background: ac }} /></span>{k}</button>
            ))}</div>
            <p className="mt-2 text-xs text-muted">Classic POS uses these presets. Choose Aurora above for light/dark mode and your own accent colour.</p>
          </div>
        )} />
      </Card>
    </div>
  )
}
