'use client'

import { cx } from '@/lib/format'

/** Quick picks for a category colour; the last button opens the full colour picker. */
export const CATEGORY_COLORS = ['#f97316', '#ef4444', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899', '#a16207', '#64748b']

/** Category colour: tints its tiles on the POS "Name grid" and marks it in lists. */
export function CategoryColor({ value, onChange, size = 'md' }: { value: string; onChange: (color: string) => void; size?: 'sm' | 'md' }) {
  const dot = size === 'sm' ? 'size-5' : 'size-7'
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {CATEGORY_COLORS.map((c) => (
        <button key={c} type="button" aria-label={`Colour ${c}`} onClick={() => onChange(c)} style={{ background: c }}
          className={cx('rounded-full border-2 transition', dot, value.toLowerCase() === c ? 'border-ink scale-110' : 'border-transparent hover:scale-110')} />
      ))}
      <label className={cx('relative grid cursor-pointer place-items-center overflow-hidden rounded-full border border-line bg-surface-2 text-[10px] font-bold text-muted', dot)} title="Another colour">
        +<input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  )
}
