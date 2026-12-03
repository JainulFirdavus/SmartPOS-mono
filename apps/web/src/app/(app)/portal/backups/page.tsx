'use client'

import { useState } from 'react'
import { Cloud, DatabaseBackup, ShieldAlert } from 'lucide-react'
import { BackupList, RestoreDialog } from '@/components/backup-list'
import { Badge, Button, Card, CardHeader, PageHeader, Spinner, useUI } from '@/components/ui'
import { useData } from '@/hooks'
import { api, download } from '@/services/api'
import { backupEndpoints, type BackupEntry } from '@/services/endpoints'
import { useAdmin } from '../session'

type View = {
  backups: BackupEntry[]
  driveError: string | null
  running: string | null
  daily: { enabled: boolean; time: string; keepDays: number }
  drive: { connected: boolean }
}

/** The owner's backups of this restaurant: daily, on the server and in Google Drive, with restore. */
export default function BackupsPage() {
  const { token, me, support } = useAdmin()
  const { toast } = useUI()
  const owner = me.user.role === 'owner' || support
  const { data, loading, reload } = useData<View>(owner ? backupEndpoints.restaurant : null, token)
  const [busy, setBusy] = useState(false)
  const [restoring, setRestoring] = useState<BackupEntry | null>(null)

  const run = async () => {
    setBusy(true)
    try {
      await api(backupEndpoints.restaurantRun, { method: 'POST', token })
      toast('Backup saved')
      await reload()
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusy(false) }
  }
  const restore = async () => {
    if (!restoring) return
    setBusy(true)
    try {
      await api(backupEndpoints.restaurantRestore(restoring.name), { method: 'POST', token })
      toast('Restored. Screens reload with the restored data.')
      setRestoring(null)
      setTimeout(() => window.location.reload(), 1200)
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusy(false) }
  }

  if (!owner) {
    return (
      <>
        <PageHeader title="Backups" />
        <Card><p className="flex items-center gap-2 text-sm text-muted"><ShieldAlert className="size-4" /> Only the restaurant owner can see and restore backups.</p></Card>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Backups" subtitle="A copy of your restaurant is saved every day: menu, tables, orders, invoices, customers, staff, settings and images. Restore it if something is deleted or changed by mistake."
        actions={<Button loading={busy && !restoring} disabled={busy || !!data?.running} icon={<DatabaseBackup className="size-4" />} onClick={() => void run()}>Back up now</Button>} />
      <div className="grid gap-6">
        <Card>
          <CardHeader title="Daily backup" icon={<DatabaseBackup className="size-5" />}
            action={data ? <Badge tone={data.daily.enabled ? 'success' : 'warning'} dot>{data.daily.enabled ? `Every day at ${data.daily.time}` : 'Paused by the platform'}</Badge> : undefined} />
          {!data ? <Spinner /> : (
            <div className="grid gap-2 text-sm text-muted">
              <p>Backups are kept for {data.daily.keepDays} days{data.drive.connected ? ', on the server and in Google Drive' : ' on the server'}.</p>
              {data.drive.connected && <p className="flex items-center gap-2"><Cloud className="size-4 text-success" /> Each backup is also copied to Google Drive, so it survives even if the server is lost.</p>}
              {data.driveError && <p className="text-danger">Google Drive copies can’t be listed right now: {data.driveError}</p>}
              {data.running && <p className="font-semibold text-warning">Working: {data.running}…</p>}
              <p>Plan and billing records are not part of a restaurant backup and stay as they are.</p>
            </div>
          )}
        </Card>
        <Card padded={false}>
          <div className="p-5 pb-0"><CardHeader title="Your backups" subtitle="Newest first. Restoring replaces this restaurant’s current data with the backup." /></div>
          {loading && !data ? <Spinner /> : (
            <BackupList backups={data?.backups ?? []} busy={busy}
              onDownload={(b) => void download(backupEndpoints.restaurantFile(b.name), token, b.name).catch((e) => toast((e as Error).message, 'error'))}
              onRestore={setRestoring} />
          )}
        </Card>
      </div>
      <RestoreDialog backup={restoring} what={me.merchant.name} busy={busy} onCancel={() => setRestoring(null)} onConfirm={() => void restore()}>
        <p>Your menu, tables, orders, invoices, customers, staff, devices, settings and images go back to how they were in this backup. Anything added after it is removed.</p>
        <p className="font-semibold">Do this when the restaurant is closed: orders taken during the restore can be lost.</p>
      </RestoreDialog>
    </>
  )
}
