'use client'

import { cx } from '@/lib/format'
import type { KioskDish } from '../kiosk.types'

/** Popular / chef’s special / spicy / vegetarian markers on dish cards and in the dish sheet. */
export function DishBadges({ item, inline }: { item: KioskDish; inline?: boolean }) {
  const tags = [
    item.isPopular && { label: '★ Popular', cls: 'text-amber-600' },
    item.isChefSpecial && { label: '👨‍🍳 Chef’s special', cls: 'text-primary-deep' },
    item.isSpicy && { label: '🌶 Spicy', cls: 'text-red-600' },
    item.isVegetarian && { label: '🌿 Vegetarian', cls: 'text-green-700' },
  ].filter(Boolean) as { label: string; cls: string }[]
  if (!tags.length) return null
  if (inline) return <>{tags.map((t) => <span key={t.label} className={cx('rounded-full bg-surface-2 px-3 py-1 text-sm font-bold', t.cls)}>{t.label}</span>)}</>
  return <span className="absolute left-3 top-3 flex flex-col items-start gap-1">{tags.map((t) => <span key={t.label} className={cx('rounded-full bg-white/95 px-3 py-1 text-xs font-bold shadow', t.cls)}>{t.label}</span>)}</span>
}
