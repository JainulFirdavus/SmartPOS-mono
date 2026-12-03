'use client'

import { ImageField } from '@/components/image-field'
import { Card, CardHeader, Field, Input, Select, Textarea } from '@/components/ui'
import { type S, type SettingsTabProps } from '../settings.config'

/** Company details and what is printed at the top of receipts (with the store logo). */
export function BusinessTab({ s, set, biz, setBiz, logo, setLogo, token }: Pick<SettingsTabProps, 's' | 'set'> & { biz: S; setBiz: (b: S) => void; logo: string | null; setLogo: (url: string | null) => void; token: string }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Company" subtitle="Your account details with us" />
          <div className="grid gap-4">
            <Field label="Business name"><Input value={biz.name} onChange={(e) => setBiz({ ...biz, name: e.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Registered company name"><Input value={biz.legalName} onChange={(e) => setBiz({ ...biz, legalName: e.target.value })} /></Field>
              <Field label="Registration no. (SSM)"><Input value={biz.registrationNo} onChange={(e) => setBiz({ ...biz, registrationNo: e.target.value })} /></Field>
              <Field label="Email"><Input type="email" value={biz.email} onChange={(e) => setBiz({ ...biz, email: e.target.value })} /></Field>
              <Field label="Time zone"><Select value={biz.timezone} onChange={(e) => setBiz({ ...biz, timezone: e.target.value })}>{['Asia/Kuala_Lumpur', 'Asia/Singapore', 'Asia/Jakarta', 'Asia/Bangkok', 'Asia/Kolkata', 'Asia/Dubai', 'Europe/London'].map((t) => <option key={t}>{t}</option>)}</Select></Field>
            </div>
          </div>
        </Card>
        <Card><CardHeader title="On receipts" subtitle="Printed at the top of every receipt" />
          <div className="grid gap-4">
            <div className="grid grid-cols-[120px_1fr] gap-4">
              <ImageField token={token} label="Store logo" aspect="aspect-square" value={logo} onChange={setLogo} />
              <div className="grid content-start gap-4">
                <Field label="Store name"><Input value={s.storeName} onChange={(e) => set('storeName', e.target.value)} /></Field>
                <p className="text-xs text-muted">The logo shows on the POS, kiosk, customer display and QR menu.</p>
              </div>
            </div>
            <Field label="Address"><Textarea value={s.address} onChange={(e) => set('address', e.target.value)} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Phone"><Input value={s.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
              <Field label="Currency"><Select value={s.currency} onChange={(e) => set('currency', e.target.value)}>{['MYR', 'SGD', 'IDR', 'THB', 'INR', 'USD', 'AED'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
            </div>
          </div>
        </Card>
      </div>
  )
}
