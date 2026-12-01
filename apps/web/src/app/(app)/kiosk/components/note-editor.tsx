'use client'

import { useState } from 'react'
import { Check, ChefHat } from 'lucide-react'
import { Button } from '@/components/ui'
import { cx } from '@/lib/format'
import { toggleChip } from '../kiosk.utils'

/** One-tap instructions plus a free-text box, both feeding the same note. */
export function NoteChips({ value, quickNotes, onChange }: { value: string; quickNotes: string[]; onChange: (v: string) => void }) {
  const parts = value.split(',').map((x) => x.trim())
  return (
    <>
      {quickNotes.length > 0 && <div className="flex flex-wrap gap-2.5">
        {quickNotes.map((c) => {
          const on = parts.includes(c)
          return <button key={c} type="button" onClick={() => onChange(toggleChip(value, c))} className={cx('min-h-14 rounded-2xl border-[3px] px-5 text-lg font-bold transition', on ? 'border-primary bg-primary-soft text-primary-deep' : 'border-line')}>{on && <Check className="mr-1.5 inline size-5" />}{c}</button>
        })}
      </div>}
      <input value={value} maxLength={200} onChange={(e) => onChange(e.target.value)} placeholder="Or type your own, e.g. no peanuts, well done" className="mt-3 h-16 w-full rounded-2xl border-2 border-line bg-surface px-5 text-xl outline-none focus:border-primary" />
    </>
  )
}

export function NoteEditor({ initial, quickNotes, onSave, onCancel }: { initial: string; quickNotes: string[]; onSave: (note: string) => void; onCancel: () => void }) {
  const [note, setNote] = useState(initial)
  return (
    <div className="mt-5">
      <div className="mb-3 flex items-center gap-2 text-xl font-bold"><ChefHat className="size-6 text-primary" />Instructions for the chef</div>
      <NoteChips value={note} quickNotes={quickNotes} onChange={setNote} />
      <div className="mt-6 flex gap-3">
        <Button size="xl" variant="secondary" className="!h-16 flex-1 !text-xl" onClick={onCancel}>Cancel</Button>
        {initial && <Button size="xl" variant="secondary" className="!h-16 flex-1 !text-xl" onClick={() => onSave('')}>Remove</Button>}
        <Button size="xl" className="!h-16 flex-1 !text-xl" onClick={() => onSave(note.trim())}>Save</Button>
      </div>
    </div>
  )
}
