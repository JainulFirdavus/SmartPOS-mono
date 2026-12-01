'use client'

import type { KioskLayout } from '@rp/shared/features'
import { cx } from '@/lib/format'
import type { KioskCategory } from '../kiosk.types'

type Props = { categories: KioskCategory[]; selected: string | null; onSelect: (id: string) => void; layout: KioskLayout }

/** Categories as a row across the top or a column down the side (Settings → Kiosk screen). */
export function CategoryNav({ categories, selected, onSelect, layout }: Props) {
  if (layout.categoryNav === 'top') {
    return (
      <nav className="flex shrink-0 gap-2 overflow-x-auto border-b border-line bg-surface px-4 py-3 scrollbar-none">
        {categories.map((c) => (
          <button key={c.id} onClick={() => onSelect(c.id)} className={cx('flex shrink-0 items-center gap-2 rounded-[var(--k-r)] px-5 py-3 font-bold transition', selected === c.id ? 'bg-primary text-on-primary shadow-lg' : 'bg-surface-2 hover:bg-primary-soft')}>
            {layout.categoryImages && (c.imageUrl ? <img src={c.imageUrl} alt="" className="size-9 rounded-lg object-cover" /> : <span className="text-2xl">{c.emoji}</span>)}
            <span className="whitespace-nowrap text-base">{c.name}</span>
          </button>
        ))}
      </nav>
    )
  }
  return (
    <nav className="w-36 shrink-0 overflow-y-auto border-r border-line bg-surface p-3 scrollbar-none sm:w-48">
      {categories.map((c) => (
        <button key={c.id} onClick={() => onSelect(c.id)} className={cx('mb-2 flex w-full flex-col items-center gap-2 rounded-[var(--k-r)] p-3 text-center font-bold transition', selected === c.id ? 'bg-primary text-on-primary shadow-lg' : 'hover:bg-surface-2')}>
          {layout.categoryImages && (c.imageUrl ? <img src={c.imageUrl} alt="" className="size-14 rounded-2xl object-cover" /> : <span className="text-4xl">{c.emoji}</span>)}
          <span className="text-sm leading-tight">{c.name}</span>
        </button>
      ))}
    </nav>
  )
}
