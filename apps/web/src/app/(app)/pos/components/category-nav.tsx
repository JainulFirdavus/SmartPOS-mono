'use client'

import { cx } from '@/lib/format'
import type { Category } from '../pos.types'

type Props = { categories: Category[]; selected: string; searching: boolean; onSelect: (id: string) => void; className?: string }

/** "Popular" first, then every category. */
const withPopular = (categories: Category[]) => [{ id: 'all', name: 'Popular', emoji: '⭐' }, ...categories]

/** Categories as a column at the side of the dishes (Settings → POS screen → Side). */
export function CategoryRail({ categories, selected, searching, onSelect, className }: Props) {
  return (
    <nav className={cx('hidden shrink-0 flex-col gap-1 overflow-y-auto border-r border-line bg-sidebar p-2 scroll-thin', className)}>
      {withPopular(categories).map((c) => (
        <button key={c.id} onClick={() => onSelect(c.id)} className={cx('flex flex-col items-center gap-1 rounded-2xl px-2 py-3 text-center text-xs font-bold transition', selected === c.id && !searching ? 'bg-primary text-on-primary' : 'text-sidebar-ink hover:bg-surface-2')}>
          <span className="text-2xl">{c.emoji}</span><span className="line-clamp-2">{c.name}</span>
        </button>
      ))}
    </nav>
  )
}

/** Categories as a row of chips (top or bottom, and always on small screens). */
export function CategoryChipBar({ categories, selected, searching, onSelect, className, chipClass }: Props & { chipClass: string }) {
  return (
    <div className={cx('flex gap-2 overflow-x-auto px-3 scrollbar-none', className)}>
      {withPopular(categories).map((c) => (
        <button key={c.id} onClick={() => onSelect(c.id)} className={cx('flex shrink-0 items-center gap-1.5 rounded-full font-bold', chipClass, selected === c.id && !searching ? 'bg-primary text-on-primary' : 'bg-surface-2')}>{c.emoji} {c.name}</button>
      ))}
    </div>
  )
}
