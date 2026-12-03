'use client'

import { useEffect, useState } from 'react'
import { Cloud, CloudOff, DatabaseBackup, Save, Store } from 'lucide-react'
import { BackupList, RestoreDialog } from '@/components/backup-list'
import { Badge, Button, Card, CardHeader, Field, Input, PageHeader, Select, Spinner, Toggle, useUI } from '@/components/ui'
import { useData } from '@/hooks'
import { dateTime } from '@/lib/format'
import { api, download } from '@/services/api'
import { backupEndpoints, superIdentityEndpoints, type BackupEntry } from '@/services/endpoints'
import { useSuper } from '../session'

type Settings = {
  enabled: boolean
  time: string
  keepDays: number
  lastRun: { at: string; ok: boolean; message: string } | null
  drive: { configured: boolean; connected: boolean; email: string | null; redirectUri: string }
}
type View = { settings: Settings; backups: BackupEntry[]; driveError: string | null; running: string | null }
type RestaurantView = { restaurant: { id: string; name: string } | null; backups: BackupEntry[]; driveError: string | null; running: string | null }

/** Super admin backups: the daily schedule, Google Drive, whole-platform backups and any restaurant's backups. */
export default function SuperBackups() {
  const { token } = useSuper()
  const { toast } = useUI()
  const { data, loading, reload } = useData<View>(backupEndpoints.super, token)
  const { data: merchants } = useData<{ id: string; name: string }[]>(superIdentityEndpoints.merchants(), token)
  const [mid, setMid] = useState('')
  const { data: rest, reload: reloadRest } = useData<RestaurantView>(mid ? backupEndpoints.superRestaurant(mid) : null, token)
  const [form, setForm] = useState<Pick<Settings, 'enabled' | 'time' | 'keepDays'> | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [restoring, setRestoring] = useState<{ kind: 'platform' | 'restaurant'; backup: BackupEntry } | null>(null)

  useEffect(() => { if (data && !form) setForm({ enabled: data.settings.enabled, time: data.settings.time, keepDays: data.settings.keepDays }) }, [data, form])
  // Back from Google's sign-in page: ?drive=connected | cancelled | error&message=…
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const drive = q.get('drive')
    if (!drive) return
    if (drive === 'connected') toast('Google Drive connected. New backups are copied there.')
    else if (drive === 'error') toast(q.get('message') || 'Could not connect Google Drive', 'error')
    window.history.replaceState(null, '', window.location.pathname)
  }, [toast])

  const act = async (label: string, work: () => Promise<unknown>, done?: string) => {
    setBusy(label)
    try {
      await work()
      if (done) toast(done)
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(null)
    }
  }

  const s = data?.settings
  const restaurantName = merchants?.find((m) => m.id === mid)?.name ?? 'this restaurant'

  return (
    <>
      <PageHeader title="Backups" subtitle="Every day the whole platform is backed up, and each restaurant separately so owners can restore their own. Kept on this server and copied to Google Drive."
        actions={<Button loading={busy === 'run'} disabled={!!busy || !!data?.running} icon={<DatabaseBackup className="size-4" />}
          onClick={() => void act('run', async () => { const r = await api<{ ok: boolean; message: string }>(backupEndpoints.superRun, { body: { scope: 'all' }, token }); toast(r.message, r.ok ? 'success' : 'warning'); await reload() })}>Back up everything now</Button>} />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Daily backup" icon={<DatabaseBackup className="size-5" />}
            action={s?.lastRun ? <Badge tone={s.lastRun.ok ? 'success' : 'danger'} dot>{s.lastRun.ok ? 'Last run OK' : 'Last run had problems'}</Badge> : undefined} />
          {!form || !s ? <Spinner /> : (
            <div className="grid gap-4">
              <Toggle checked={form.enabled} onChange={(v) => setForm({ ...form, enabled: v })} label="Back up every day" description="The platform and every restaurant, at the time below (this server’s clock)." />
              <div className="grid grid-cols-2 gap-4">
                <Field label="Time"><Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></Field>
                <Field label="Keep for (days)" hint="Older backups are deleted, here and in Drive"><Input type="number" min={1} max={365} value={form.keepDays} onChange={(e) => setForm({ ...form, keepDays: Number(e.target.value) })} /></Field>
              </div>
              {s.lastRun && <p className="text-sm text-muted">Last run {dateTime(s.lastRun.at)}: {s.lastRun.message}</p>}
              <Button className="w-fit" loading={busy === 'save'} disabled={!!busy} icon={<Save className="size-4" />}
                onClick={() => void act('save', async () => { await api(backupEndpoints.superSettings, { method: 'PUT', body: form, token }); await reload() }, 'Saved')}>Save</Button>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Google Drive" icon={s?.drive.connected ? <Cloud className="size-5" /> : <CloudOff className="size-5" />}
            action={s ? <Badge tone={s.drive.connected ? 'success' : 'neutral'} dot>{s.drive.connected ? 'Connected' : 'Not connected'}</Badge> : undefined} />
          {!s ? <Spinner /> : !s.drive.configured ? (
            <div className="grid gap-2 text-sm text-muted">
              <p>To copy backups to Google Drive, create an OAuth client once in Google Cloud Console (APIs & Services → Credentials → OAuth client ID → Web application), enable the Google Drive API, and add this redirect URI:</p>
              <code className="break-all rounded-lg bg-surface-2 px-2 py-1 text-xs">{s.drive.redirectUri}</code>
              <p>Then put <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> in the server’s .env file, restart the server and come back here.</p>
            </div>
          ) : s.drive.connected ? (
            <div className="grid gap-3 text-sm">
              <p>Backups are copied to the <b>Smart POS backups</b> folder of <b>{s.drive.email ?? 'the connected account'}</b>. Smart POS can only see the files it put there.</p>
              {data?.driveError && <p className="text-danger">{data.driveError}</p>}
              <Button className="w-fit" variant="secondary" loading={busy === 'disconnect'} disabled={!!busy}
                onClick={() => void act('disconnect', async () => { await api(backupEndpoints.driveDisconnect, { method: 'POST', token }); await reload() }, 'Google Drive disconnected')}>Disconnect</Button>
            </div>
          ) : (
            <div className="grid gap-3 text-sm text-muted">
              <p>Sign in with the Google account whose Drive should keep the backups. Smart POS only gets access to the files it creates.</p>
              <Button className="w-fit" loading={busy === 'connect'} disabled={!!busy} icon={<Cloud className="size-4" />}
                onClick={() => void act('connect', async () => {
                  const r = await api<{ url: string }>(backupEndpoints.driveConnect, { body: { returnTo: `${window.location.origin}/super/backups` }, token })
                  window.location.href = r.url
                })}>Connect Google Drive</Button>
            </div>
          )}
        </Card>
      </div>

      <Card padded={false} className="mt-6">
        <div className="p-5 pb-0"><CardHeader title="Whole platform" subtitle="Every restaurant, plan, subscription, user and image. Restoring puts the entire platform back to that moment." /></div>
        {loading && !data ? <Spinner /> : (
          <BackupList backups={data?.backups ?? []} busy={!!busy}
            onDownload={(b) => void download(backupEndpoints.superFile(b.name), token, b.name).catch((e) => toast((e as Error).message, 'error'))}
            onRestore={(b) => setRestoring({ kind: 'platform', backup: b })}
            onDelete={(b) => void act('delete', async () => { await api(backupEndpoints.superFile(b.name), { method: 'DELETE', token }); await reload() }, 'Backup deleted')} />
        )}
      </Card>

      <Card padded={false} className="mt-6">
        <div className="p-5 pb-0">
          <CardHeader title="One restaurant" icon={<Store className="size-5" />} subtitle="Restore a single restaurant without touching the others (the same backups its owner sees)."
            action={mid ? <Button size="sm" variant="secondary" loading={busy === 'run-one'} disabled={!!busy}
              onClick={() => void act('run-one', async () => { await api(backupEndpoints.superRestaurantRun(mid), { method: 'POST', token }); await reloadRest() }, 'Backup saved')}>Back up now</Button> : undefined} />
          <Select className="mb-4 max-w-sm" value={mid} onChange={(e) => setMid(e.target.value)}>
            <option value="">Choose a restaurant…</option>
            {merchants?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </Select>
        </div>
        {mid && (!rest ? <Spinner /> : (
          <BackupList backups={rest.backups} busy={!!busy}
            onDownload={(b) => void download(backupEndpoints.superRestaurantFile(mid, b.name), token, b.name).catch((e) => toast((e as Error).message, 'error'))}
            onRestore={(b) => setRestoring({ kind: 'restaurant', backup: b })}
            onDelete={(b) => void act('delete', async () => { await api(backupEndpoints.superRestaurantFile(mid, b.name), { method: 'DELETE', token }); await reloadRest() }, 'Backup deleted')} />
        ))}
      </Card>

      <RestoreDialog backup={restoring?.backup ?? null} what={restoring?.kind === 'platform' ? 'the whole platform' : restaurantName} busy={busy === 'restore'}
        onCancel={() => setRestoring(null)}
        onConfirm={() => void act('restore', async () => {
          if (!restoring) return
          const r = restoring.kind === 'platform'
            ? await api<{ safetyBackup: string }>(backupEndpoints.superRestore(restoring.backup.name), { body: { confirm: 'RESTORE' }, token })
            : await api<{ safetyBackup: string }>(backupEndpoints.superRestaurantRestore(mid, restoring.backup.name), { method: 'POST', token })
          toast(`Restored. Safety backup: ${r.safetyBackup}`)
          setRestoring(null)
          await Promise.all([reload(), mid ? reloadRest() : null])
        })}>
        {restoring?.kind === 'platform'
          ? <p><b>Every restaurant</b>, plan, subscription, user and image goes back to this backup. Everything that happened after it, on every restaurant, is removed.</p>
          : <p>Only <b>{restaurantName}</b> goes back to this backup: menu, tables, orders, invoices, customers, staff, devices, settings and images. Other restaurants and billing are not touched.</p>}
      </RestoreDialog>
    </>
  )
}
