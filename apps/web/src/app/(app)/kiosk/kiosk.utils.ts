'use client'

import type { Line } from './kiosk.types'

/** Same dish + same options + same instructions = one cart line. */
export const lineKey = (l: Pick<Line, 'itemId' | 'modifierIds' | 'note'>) => `${l.itemId}|${[...l.modifierIds].sort().join(',')}|${l.note.trim().toLowerCase()}`

/** Adds or removes one quick instruction in a comma-separated note, keeping anything typed by hand. */
export function toggleChip(note: string, chip: string) {
  const parts = note.split(',').map((x) => x.trim()).filter(Boolean)
  const next = parts.includes(chip) ? parts.filter((x) => x !== chip) : [...parts, chip]
  return next.join(', ').slice(0, 200)
}
