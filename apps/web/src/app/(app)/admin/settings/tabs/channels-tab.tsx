'use client'

import type { FeatureKey } from '@rp/shared/features'
import { Card, CardHeader, Toggle } from '@/components/ui'
import { QuickNotesEditor } from '../quick-notes'
import { type SettingsTabProps } from '../settings.config'

/** QR table ordering and self-ordering kiosk options (locked when the plan lacks them). */
export function ChannelsTab({ s, set, has }: Pick<SettingsTabProps, 's' | 'set'> & { has: (feature: FeatureKey) => boolean }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="QR table ordering" subtitle={has('qr_ordering') ? 'Guests order from the QR code on their table' : 'Upgrade to Standard to take orders from QR codes'} />
          <div className="grid gap-4">
            <Toggle disabled={!has('qr_ordering')} checked={s.qrAutoAccept} onChange={(v) => set('qrAutoAccept', v)} label="Send QR orders straight to the kitchen" description="Off: staff accept each order on the POS first (recommended)" />
            <Toggle disabled={!has('qr_ordering')} checked={s.qrRequireName} onChange={(v) => set('qrRequireName', v)} label="Ask guests for their name" />
            <Toggle disabled={!has('qr_ordering')} checked={s.qrAllowTakeaway} onChange={(v) => set('qrAllowTakeaway', v)} label="Allow takeaway from the table QR" />
          </div>
        </Card>
        <Card><CardHeader title="Self-ordering kiosk" subtitle={has('kiosk') ? 'Kiosks paired under Devices' : 'Kiosks are part of the Premium plan'} />
          <div className="grid gap-4">
            <Toggle disabled={!has('kiosk')} checked={s.kioskDineIn} onChange={(v) => set('kioskDineIn', v)} label="Offer “Eat here” on the kiosk" />
            <Toggle disabled={!has('kiosk')} checked={s.kioskAutoAccept} onChange={(v) => set('kioskAutoAccept', v)} label="Send kiosk orders straight to the kitchen" description="Off: the guest pays at the counter and staff accept the order" />
            <QuickNotesEditor disabled={!has('kiosk')} value={s.kioskQuickNotes} onChange={(v) => set('kioskQuickNotes', v)} />
          </div>
        </Card>
      </div>
  )
}
