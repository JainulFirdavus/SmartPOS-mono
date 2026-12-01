'use client'

import { round2 } from '@rp/shared/money'
import type { Line, Promo } from './kiosk.types'

/** Same dish + same options + same instructions = one cart line. */
export const lineKey = (l: Pick<Line, 'itemId' | 'modifierIds' | 'note'>) => `${l.itemId}|${[...l.modifierIds].sort().join(',')}|${l.note.trim().toLowerCase()}`

/** Adds or removes one quick instruction in a comma-separated note, keeping anything typed by hand. */
export function toggleChip(note: string, chip: string) {
  const parts = note.split(',').map((x) => x.trim()).filter(Boolean)
  const next = parts.includes(chip) ? parts.filter((x) => x !== chip) : [...parts, chip]
  return next.join(', ').slice(0, 200)
}

/** Dish price after its own discount. */
export const discountedPrice = (price: number, discountPercent?: number | null) => (discountPercent ? round2((price * (100 - discountPercent)) / 100) : price)

/** Background for an offer card: its photo, or a gradient in its colour. */
export const offerBackground = (p: Pick<Promo, 'imageUrl' | 'color'>) =>
  p.imageUrl ? `linear-gradient(180deg, #0000 20%, #000b), url(${p.imageUrl}) center/cover` : `linear-gradient(135deg, ${p.color || 'var(--primary)'}, color-mix(in srgb, ${p.color || 'var(--primary)'} 55%, #000))`
