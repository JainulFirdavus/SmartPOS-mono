'use client'

import { useState } from 'react'
import type { ReactNode } from 'react'
import { Cloud, DatabaseBackup, Download, HardDrive, RotateCcw, Trash2 } from 'lucide-react'
import { Badge, Button, EmptyState, IconButton, Input, Modal, Table } from '@/components/ui'
import { dateTime } from '@/lib/format'
import type { BackupEntry } from '@/services/endpoints'

const TRIGGER: Record<BackupEntry['trigger'], { label: string; tone: 'neutral' | 'info' | 'warning' }> = {
  daily: { label: 'Daily', tone: 'neutral' },
  manual: { label: 'Backed up now', tone: 'info' },
  'before-restore': { label: 'Before a restore', tone: 'warning' },
}

export const fileSize = (bytes: number) =>
  bytes >= 1 << 30 ? `${(bytes / (1 << 30)).toFixed(1)} GB` : bytes >= 1 << 20 ? `${(bytes / (1 << 20)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`

/** Backups with where each copy is (this server / Google Drive) and Download, Restore and (optionally) Delete. */
export function BackupList({ backups, busy, onDownload, onRestore, onDelete }: {
  backups: BackupEntry[]
  busy?: boolean
  onDownload: (b: BackupEntry) => void
  onRestore: (b: BackupEntry) => void
  onDelete?: (b: BackupEntry) => void
}) {
  if (!backups.length) return <EmptyState icon={<DatabaseBackup className="size-6" />} title="No backups yet">The first one is made at the daily backup time, or press “Back up now”.</EmptyState>
  return (
    <Table head={['Made', 'Why', 'Size', 'Kept on', '']}>
      {backups.map((b) => (
        <tr key={b.name}>
          <td className="whitespace-nowrap"><div className="font-semibold">{dateTime(b.createdAt)}</div><div className="text-xs text-faint">{b.name}</div></td>
          <td><Badge tone={TRIGGER[b.trigger]?.tone ?? 'neutral'}>{TRIGGER[b.trigger]?.label ?? b.trigger}</Badge></td>
          <td className="whitespace-nowrap text-muted">{fileSize(b.size)}</td>
          <td>
            <div className="flex flex-wrap gap-1.5">
              {b.local && <Badge tone="neutral"><HardDrive className="size-3.5" /> This server</Badge>}
              {b.inDrive && <Badge tone="success"><Cloud className="size-3.5" /> Google Drive</Badge>}
              {b.driveError && !b.inDrive && <span title={b.driveError}><Badge tone="danger">Drive copy failed</Badge></span>}
            </div>
          </td>
          <td>
            <div className="flex justify-end gap-1">
              <IconButton label="Download" disabled={busy} onClick={() => onDownload(b)}><Download className="size-4" /></IconButton>
              <Button size="sm" variant="secondary" disabled={busy} icon={<RotateCcw className="size-4" />} onClick={() => onRestore(b)}>Restore</Button>
              {onDelete && <IconButton label="Delete" disabled={busy} onClick={() => onDelete(b)}><Trash2 className="size-4 text-danger" /></IconButton>}
            </div>
          </td>
        </tr>
      ))}
    </Table>
  )
}

/** "Type RESTORE to confirm": a restore replaces current data, so it needs more than one click. */
export function RestoreDialog({ backup, what, children, busy, onCancel, onConfirm }: {
  backup: BackupEntry | null
  what: string
  children?: ReactNode
  busy?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const [typed, setTyped] = useState('')
  const close = () => { setTyped(''); onCancel() }
  return (
    <Modal open={!!backup} onClose={busy ? () => {} : close} title={`Restore ${what}?`} subtitle={backup ? `Back to ${dateTime(backup.createdAt)}` : undefined}
      footer={<>
        <Button variant="secondary" disabled={busy} onClick={close}>Cancel</Button>
        <Button variant="danger" loading={busy} disabled={typed.trim().toUpperCase() !== 'RESTORE'} icon={<RotateCcw className="size-4" />} onClick={onConfirm}>Restore</Button>
      </>}>
      <div className="grid gap-4 text-sm">
        {children}
        <p className="rounded-xl bg-surface-2 px-3 py-2 text-muted">A backup of how things are right now is made first (“Before a restore”), so you can undo this by restoring that one.</p>
        <label className="grid gap-1.5 font-semibold">Type RESTORE to confirm
          <Input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="RESTORE" disabled={busy} />
        </label>
      </div>
    </Modal>
  )
}
