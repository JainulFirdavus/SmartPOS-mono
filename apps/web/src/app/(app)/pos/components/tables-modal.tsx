'use client'

import { useEffect, useState } from 'react'
import { Users } from 'lucide-react'
import { Badge, Modal, Segmented } from '@/components/ui'
import { isPlaced, PLAN_FLOOR_STYLE, planFont, type PlanPlace } from '@/components/floor-plan'
import { cx, minutesSince } from '@/lib/format'

/* ---------------- Tables ---------------- */

export type TableRow = Partial<PlanPlace> & { id: string; name: string; area: string; seats: number; billId: string | null; billTotal: number; guests: number | null; openedAt: string | null; pendingOrders: number; readyOrders: number; isActive: boolean }

type Props = { tables: TableRow[]; money: (n: number) => string; currentBillId: string | null; onClose: () => void; onPick: (t: TableRow) => void }
type View = 'plan' | 'list'
const VIEW_KEY = 'pos.tablesView'

/** Status colours: the same on the plan, the list and the legend. */
function status(t: TableRow) {
  if (t.pendingOrders > 0) return { key: 'new', label: `${t.pendingOrders} new`, cls: 'border-warning bg-warning-soft text-ink' }
  if (t.readyOrders > 0) return { key: 'ready', label: 'Ready', cls: 'border-success bg-success-soft text-ink' }
  if (t.billId) return { key: 'busy', label: 'Occupied', cls: 'border-primary/60 bg-primary-soft text-ink' }
  return { key: 'free', label: 'Free', cls: 'border-line bg-surface text-ink hover:border-primary/50' }
}

const LEGEND = [
  { label: 'Free', cls: 'border-line bg-surface' },
  { label: 'Occupied', cls: 'border-primary/60 bg-primary-soft' },
  { label: 'New order', cls: 'border-warning bg-warning-soft' },
  { label: 'Ready', cls: 'border-success bg-success-soft' },
]

export function TablesModal({ tables, money, currentBillId, onClose, onPick }: Props) {
  const areas = [...new Set(tables.map((t) => t.area))]
  const [area, setArea] = useState(areas[0] ?? '')
  const [view, setView] = useState<View>('plan')
  useEffect(() => { const v = localStorage.getItem(VIEW_KEY); if (v === 'plan' || v === 'list') setView(v) }, [])
  const chooseView = (v: View) => { setView(v); localStorage.setItem(VIEW_KEY, v) }

  const list = tables.filter((t) => t.isActive && (!area || t.area === area))
  const placed = list.filter((t) => isPlaced({ planX: t.planX ?? null, planY: t.planY ?? null }))
  const hasPlan = placed.length > 0
  const showPlan = hasPlan && view === 'plan'
  const loose = showPlan ? list.filter((t) => !placed.includes(t)) : list
  const counts = { free: list.filter((t) => !t.billId).length, busy: list.filter((t) => t.billId).length }

  return (
    <Modal open onClose={onClose} size="full" title="Tables" subtitle={`${counts.free} free · ${counts.busy} occupied. Tap a free table to start an order, or an occupied one to open its bill.`}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {areas.length > 1 && <Segmented value={area} onChange={setArea} options={areas.map((a) => ({ value: a, label: a }))} />}
        {hasPlan && <Segmented size="sm" value={view} onChange={chooseView} options={[{ value: 'plan', label: 'Floor plan' }, { value: 'list', label: 'List' }]} />}
        <div className="ml-auto flex flex-wrap gap-3 text-xs font-semibold text-muted">
          {LEGEND.map((l) => <span key={l.label} className="inline-flex items-center gap-1.5"><span className={cx('size-3 rounded border-2', l.cls)} />{l.label}</span>)}
        </div>
      </div>

      {showPlan && (
        <div className="relative mx-auto w-full rounded-2xl border border-line bg-surface-2" style={{ ...PLAN_FLOOR_STYLE, maxWidth: 'min(100%, calc((100dvh - 15rem) * 1.5))' }}>
          {placed.map((t) => {
            const st = status(t)
            const p = t as TableRow & PlanPlace
            return (
              <button key={t.id} onClick={() => onPick(t)} title={`${t.name} · ${st.label}`}
                className={cx('absolute grid place-items-center overflow-hidden border-2 p-0.5 text-center shadow-sm transition active:scale-95', p.shape === 'round' ? 'rounded-full' : 'rounded-xl', st.cls,
                  currentBillId && t.billId === currentBillId && 'z-10 ring-4 ring-primary', st.key === 'new' && 'animate-pulse')}
                style={{ left: `${p.planX}%`, top: `${p.planY}%`, width: `${p.planW}%`, height: `${p.planH}%`, fontSize: planFont(p) }}>
                <span className="leading-none">
                  <span className="block font-display font-extrabold">{t.name}</span>
                  {t.billId
                    ? <span className="mt-0.5 block text-[0.5em] font-bold tabular">{money(t.billTotal)}{t.openedAt ? ` · ${minutesSince(t.openedAt)}m` : ''}</span>
                    : <span className="mt-0.5 block text-[0.45em] font-semibold text-muted">{t.seats} seats</span>}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {loose.length > 0 && (
        <>
          {showPlan && <div className="mb-2 mt-5 text-xs font-bold uppercase tracking-wider text-muted">Not on the floor plan</div>}
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {loose.map((t) => {
              const st = status(t)
              return (
                <button key={t.id} onClick={() => onPick(t)} className={cx('relative flex aspect-square flex-col justify-between rounded-3xl border-2 p-4 text-left transition active:scale-95', st.cls, currentBillId && t.billId === currentBillId && 'ring-4 ring-primary')}>
                  <div className="flex items-start justify-between"><span className="font-display text-2xl font-extrabold">{t.name}</span>{t.pendingOrders > 0 && <Badge tone="warning">{t.pendingOrders} new</Badge>}{t.readyOrders > 0 && !t.pendingOrders && <Badge tone="success">ready</Badge>}</div>
                  {t.billId ? <div><div className="font-bold tabular">{money(t.billTotal)}</div><div className="flex items-center gap-1 text-xs text-muted"><Users className="size-3" />{t.guests} · {t.openedAt ? `${minutesSince(t.openedAt)} min` : ''}</div></div> : <div className="text-xs font-semibold text-muted">Free · {t.seats} seats</div>}
                </button>
              )
            })}
          </div>
        </>
      )}
      {!hasPlan && <p className="mt-4 text-center text-xs text-muted">Tip: arrange these tables as they stand in the restaurant in Restaurant portal → Tables → Floor plan.</p>}
    </Modal>
  )
}
