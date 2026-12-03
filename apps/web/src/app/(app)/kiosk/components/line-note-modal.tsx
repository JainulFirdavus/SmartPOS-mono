'use client'

import type { Line } from '../kiosk.types'
import { NoteEditor } from './note-editor'

type Props = { line: Line; quickNotes: string[]; onSave: (line: Line, note: string) => void; onClose: () => void }

/** Edit the cooking instructions of one cart line. */
export function LineNoteModal({ line, quickNotes, onSave, onClose }: Props) {
  return (
    <div className="rp-scrim fixed inset-0 z-40 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div className="rp-popup animate-pop w-full max-w-2xl rounded-t-[var(--k-r2)] bg-surface p-7 sm:rounded-[var(--k-r2)]" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-display text-3xl font-extrabold">{line.name}</h2>
        <NoteEditor initial={line.note} quickNotes={quickNotes} onSave={(n) => onSave(line, n)} onCancel={onClose} />
      </div>
    </div>
  )
}
