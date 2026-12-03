'use client'

import { Button, Card, CardHeader, Field, Input, Toggle, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { printEndpoints } from '@/services/endpoints'
import { type S } from '../settings.config'

/** The daily sales report email: on/off, recipients, time, and a test send. */
export function EmailTab({ m, setM, smtpConfigured, token }: { m: S; setM: (m: S) => void; smtpConfigured: boolean; token: string }) {
  const { toast } = useUI()
  return (
    <Card className="max-w-2xl"><CardHeader title="Daily sales report" subtitle={smtpConfigured ? 'Emailed every day at the time you choose' : 'Email is not set up on this server yet (MAIL_HOST in .env). You can still save your settings.'} />
        <div className="grid gap-4">
          <Toggle checked={!!m.enabled} onChange={(v) => setM({ ...m, enabled: v })} label="Send the daily report" />
          <Field label="Send to" hint="Comma-separated emails"><Input value={m.recipientsText ?? ''} onChange={(e) => setM({ ...m, recipientsText: e.target.value })} /></Field>
          <Field label="Time"><Input type="time" value={m.sendTime ?? '22:00'} onChange={(e) => setM({ ...m, sendTime: e.target.value })} className="w-40" /></Field>
          {m.lastSentAt && <p className="text-xs text-muted">Last sent {new Date(m.lastSentAt).toLocaleString()}{m.lastError ? ` · error: ${m.lastError}` : ''}</p>}
          <Button variant="secondary" className="w-fit" onClick={async () => { try { await api(printEndpoints.testMail, { method: 'POST', token }); toast("Today's report sent") } catch (e) { toast((e as Error).message, 'error') } }}>Send today’s report now</Button>
        </div>
      </Card>
  )
}
