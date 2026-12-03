'use client'

import type { FeatureKey } from '@rp/shared/features'
import { ImageField } from '@/components/image-field'
import { Card, CardHeader, Field, Input, Toggle } from '@/components/ui'
import { type SettingsTabProps } from '../settings.config'

/** Tax, service charge, payment methods, the DuitNow QR and loyalty points. */
export function TaxTab({ s, set, setIn, token, has }: SettingsTabProps & { token: string; has: (feature: FeatureKey) => boolean }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Tax & service charge" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tax name"><Input value={s.taxLabel} onChange={(e) => set('taxLabel', e.target.value)} /></Field>
            <Field label="Tax rate %"><Input type="number" step="0.01" value={s.taxRate} onChange={(e) => set('taxRate', e.target.value)} /></Field>
            <Field label="Tax registration no."><Input value={s.taxNumber} onChange={(e) => set('taxNumber', e.target.value)} /></Field>
            <Field label="Service charge %"><Input type="number" step="0.01" value={s.serviceChargeRate} onChange={(e) => set('serviceChargeRate', e.target.value)} /></Field>
            <div className="sm:col-span-2"><Toggle checked={s.cashRounding} onChange={(v) => set('cashRounding', v)} label="Round cash bills to 5 sen" description="Card and QR payments are charged the exact amount" /></div>
          </div>
        </Card>
        <Card><CardHeader title="Payment methods" />
          <div className="grid gap-4">
            <Toggle checked={s.paymentMethods.cash} onChange={(v) => setIn('paymentMethods', 'cash', v)} label="Cash" />
            <Toggle checked={s.paymentMethods.card} onChange={(v) => setIn('paymentMethods', 'card', v)} label="Card (terminal)" />
            <Toggle checked={s.paymentMethods.qr} onChange={(v) => setIn('paymentMethods', 'qr', v)} label="DuitNow QR / e-wallet" description="Shows your QR on the customer display with the amount" />
            <div className="grid grid-cols-[140px_1fr] items-start gap-4">
              <ImageField token={token} label="Your DuitNow QR" aspect="aspect-square" value={s.duitnowQrImage || null} onChange={(u) => set('duitnowQrImage', u ?? '')} />
              <p className="pt-7 text-xs text-muted">Upload the DuitNow / e-wallet QR from your bank. The POS and customer display show it with the amount to pay.</p>
            </div>
            {has('crm') && <div className="grid gap-4 rounded-2xl border border-line p-4">
              <Toggle checked={s.loyalty.enabled} onChange={(v) => setIn('loyalty', 'enabled', v)} label="Loyalty points" />
              <div className="grid grid-cols-2 gap-3"><Field label="Points per RM 1"><Input type="number" step="0.1" value={s.loyalty.pointsPerCurrency} onChange={(e) => setIn('loyalty', 'pointsPerCurrency', e.target.value)} /></Field><Field label="RM value of 1 point"><Input type="number" step="0.01" value={s.loyalty.redeemValue} onChange={(e) => setIn('loyalty', 'redeemValue', e.target.value)} /></Field></div>
            </div>}
          </div>
        </Card>
      </div>
  )
}
