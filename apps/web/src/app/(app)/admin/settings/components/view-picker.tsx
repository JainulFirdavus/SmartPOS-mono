'use client'

import { Check, LayoutGrid, List } from 'lucide-react'
import { DISPLAY_GRIDS, type DisplayView } from '@rp/shared/features'
import { Field, Segmented } from '@/components/ui'
import { cx } from '@/lib/format'

/** Grid or list, plus three sizes, with a small picture of each. */
export function ViewPicker({ value, onChange, which }: { value: DisplayView; onChange: (v: DisplayView) => void; which: 'kds' | 'ods' }) {
  const cells = { compact: which === 'kds' ? 6 : 8, standard: which === 'kds' ? 4 : 6, large: which === 'kds' ? 2 : 3 }
  const cols = { compact: which === 'kds' ? 3 : 4, standard: 2, large: which === 'kds' ? 1 : 2 }
  return (
    <div className="grid gap-4">
      <Field label="Layout"><Segmented value={value.layout} onChange={(layout) => onChange({ ...value, layout })} options={[{ value: 'grid', label: <span className="flex items-center gap-1.5"><LayoutGrid className="size-4" />Grid</span> }, { value: 'list', label: <span className="flex items-center gap-1.5"><List className="size-4" />List</span> }]} /></Field>
      <div>
        <div className="mb-2 text-sm font-semibold">{value.layout === 'grid' ? 'Grid size' : 'Text size'}</div>
        <div className="grid grid-cols-3 gap-3">
          {DISPLAY_GRIDS.map((g) => (
            <button key={g.value} type="button" onClick={() => onChange({ ...value, grid: g.value })} className={cx('relative rounded-2xl border-2 p-3 text-left transition', value.grid === g.value ? 'border-primary bg-primary-soft' : 'border-line hover:bg-surface-2')}>
              {value.grid === g.value && <Check className="absolute right-2 top-2 size-4 text-primary" />}
              <div className="mb-2 h-16 rounded-xl bg-[#09090b] p-1.5">
                {value.layout === 'grid'
                  ? <div className="grid h-full gap-1" style={{ gridTemplateColumns: `repeat(${cols[g.value]}, 1fr)` }}>{Array.from({ length: cells[g.value] }).map((_, i) => <span key={i} className={cx('rounded', i % 3 === 0 ? 'bg-warning/80' : 'bg-zinc-600')} />)}</div>
                  : <div className="grid h-full gap-1" style={{ gridTemplateRows: `repeat(${g.value === 'compact' ? 4 : g.value === 'standard' ? 3 : 2}, 1fr)` }}>{Array.from({ length: g.value === 'compact' ? 4 : g.value === 'standard' ? 3 : 2 }).map((_, i) => <span key={i} className="flex items-center gap-1 rounded bg-zinc-600 px-1"><span className="h-1/2 w-3 rounded-sm bg-warning/80" /><span className="h-1 flex-1 rounded bg-zinc-400" /></span>)}</div>}
              </div>
              <div className="text-sm font-bold">{g.label}</div>
              <div className="text-xs text-muted">{which === 'kds' ? g.kds : g.ods}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
