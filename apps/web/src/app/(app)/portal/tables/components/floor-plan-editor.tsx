'use client'

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Circle, LayoutGrid, RotateCcw, Save, Square, X } from 'lucide-react'
import { Button, Card, EmptyState, Field, Segmented, useUI } from '@/components/ui'
import { clamp, gridPlaces, isPlaced, PLAN_FLOOR_STYLE, planFont, round1, type PlanPlace } from '@/components/floor-plan'
import { cx } from '@/lib/format'
import { api } from '@/services/api'
import { ordersEndpoints } from '@/services/endpoints'
import type { Table } from '../tables.types'

type Place = PlanPlace & { id: string }
type Drag = { id: string; mode: 'move' | 'size'; x0: number; y0: number; start: Place; box: DOMRect }

const snap = (n: number) => Math.round(n * 2) / 2 // half a percent

/**
 * Restaurant portal → Tables → Floor plan. Drag tables to where they really are, size and shape them,
 * one plan per area. The POS tables popup shows the same plan, so staff find a table at a glance.
 */
export function FloorPlanEditor({ tables, token, onSaved }: { tables: Table[]; token: string; onSaved: () => void }) {
  const { toast, confirm } = useUI()
  const areas = useMemo(() => [...new Set(tables.map((t) => t.area))], [tables])
  const [area, setArea] = useState(areas[0] ?? '')
  const saved = useMemo(() => new Map(tables.map((t) => [t.id, { id: t.id, planX: t.planX, planY: t.planY, planW: t.planW ?? 9, planH: t.planH ?? 13, shape: t.shape ?? 'rect' } as Place])), [tables])
  const [places, setPlaces] = useState(saved)
  const [selected, setSelected] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const floor = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)

  useEffect(() => setPlaces(saved), [saved])
  useEffect(() => { if (!areas.includes(area)) setArea(areas[0] ?? '') }, [areas, area])

  const inArea = tables.filter((t) => t.area === area)
  const changed = [...places.values()].filter((p) => {
    const s = saved.get(p.id)
    return s && (s.planX !== p.planX || s.planY !== p.planY || s.planW !== p.planW || s.planH !== p.planH || s.shape !== p.shape)
  })
  const sel = selected ? places.get(selected) : undefined
  const selTable = tables.find((t) => t.id === selected)

  const update = (id: string, patch: Partial<Place>) => setPlaces((m) => {
    const next = new Map(m)
    const p = { ...next.get(id)!, ...patch }
    // Keep it on the floor.
    p.planW = clamp(p.planW, 3, 40)
    p.planH = clamp(p.planH, 3, 60)
    if (p.planX != null) p.planX = round1(clamp(p.planX, 0, 100 - p.planW))
    if (p.planY != null) p.planY = round1(clamp(p.planY, 0, 100 - p.planH))
    next.set(id, p)
    return next
  })

  const begin = (e: ReactPointerEvent, id: string, mode: Drag['mode']) => {
    if (!floor.current) return
    e.preventDefault()
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setSelected(id)
    drag.current = { id, mode, x0: e.clientX, y0: e.clientY, start: places.get(id)!, box: floor.current.getBoundingClientRect() }
  }
  const moveDrag = (e: ReactPointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = ((e.clientX - d.x0) / d.box.width) * 100
    const dy = ((e.clientY - d.y0) / d.box.height) * 100
    if (d.mode === 'move') update(d.id, { planX: snap((d.start.planX ?? 0) + dx), planY: snap((d.start.planY ?? 0) + dy) })
    else update(d.id, { planW: snap(d.start.planW + dx), planH: snap(d.start.planH + dy) })
  }
  const endDrag = () => { drag.current = null }

  // Arrow keys nudge the selected table (Shift = bigger steps).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selected || !sel || sel.planX == null || (e.target as HTMLElement)?.closest('input, textarea, select')) return
      const step = e.shiftKey ? 2 : 0.5
      const delta: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
      const d = delta[e.key]
      if (!d) return
      e.preventDefault()
      update(selected, { planX: sel.planX + d[0], planY: (sel.planY ?? 0) + d[1] })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /** A table from the "not on the plan" list goes to the middle, a little apart from the last one. */
  const placeOne = (id: string) => {
    const p = places.get(id)!
    const n = inArea.filter((t) => isPlaced(places.get(t.id)!)).length
    update(id, { planX: 50 - p.planW / 2 + (n % 5) * 2, planY: 50 - p.planH / 2 + (n % 5) * 3 })
    setSelected(id)
  }
  const arrange = async () => {
    if (inArea.some((t) => isPlaced(places.get(t.id)!)) && !(await confirm({ title: `Arrange ${area} automatically?`, message: 'Every table in this area is put in tidy rows. You can still drag them after, and nothing is saved until you press Save.', confirmLabel: 'Arrange' }))) return
    const laid = gridPlaces(inArea.map((t) => places.get(t.id)!))
    setPlaces((m) => {
      const next = new Map(m)
      for (const p of laid) next.set(p.id, p)
      return next
    })
  }
  const save = async () => {
    setBusy(true)
    try {
      await api(ordersEndpoints.tablesLayout, { body: { tables: changed.map(({ id, planX, planY, planW, planH, shape }) => ({ id, planX, planY, planW, planH, shape })) }, token })
      toast('Floor plan saved')
      onSaved()
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  if (!tables.length) return <Card><EmptyState title="No tables yet">Add tables first, then arrange them here.</EmptyState></Card>
  const unplaced = inArea.filter((t) => !isPlaced(places.get(t.id)!))

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          {areas.length > 1 && <Segmented value={area} onChange={(a) => { setArea(a); setSelected(null) }} options={areas.map((a) => ({ value: a, label: a }))} />}
          <span className="mr-auto text-xs text-muted">Drag tables into place. Drag the corner to resize. Arrow keys nudge.</span>
          <Button size="sm" variant="secondary" icon={<LayoutGrid className="size-4" />} onClick={() => void arrange()}>Arrange automatically</Button>
          <Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" />} disabled={!changed.length} onClick={() => setPlaces(saved)}>Undo changes</Button>
          <Button size="sm" icon={<Save className="size-4" />} loading={busy} disabled={!changed.length} onClick={() => void save()}>Save{changed.length ? ` (${changed.length})` : ''}</Button>
        </div>
        <div className="p-3">
          <div ref={floor} className="relative w-full touch-none select-none rounded-2xl border border-line bg-surface-2" style={PLAN_FLOOR_STYLE}
            onPointerDown={() => setSelected(null)} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
            {inArea.map((t) => {
              const p = places.get(t.id)!
              if (!isPlaced(p)) return null
              const on = selected === t.id
              return (
                <div key={t.id} onPointerDown={(e) => begin(e, t.id, 'move')}
                  className={cx('absolute grid cursor-grab place-items-center border-2 bg-surface text-center font-display font-extrabold shadow-sm transition-shadow active:cursor-grabbing',
                    p.shape === 'round' ? 'rounded-full' : 'rounded-xl', on ? 'z-10 border-primary shadow-lg ring-4 ring-primary/20' : 'border-line', !t.isActive && 'opacity-50')}
                  style={{ left: `${p.planX}%`, top: `${p.planY}%`, width: `${p.planW}%`, height: `${p.planH}%`, fontSize: planFont(p) }}>
                  <span className="leading-none">{t.name}<span className="mt-0.5 block text-[0.5em] font-semibold text-muted">{t.seats} seats</span></span>
                  {on && <span onPointerDown={(e) => begin(e, t.id, 'size')} className="absolute -bottom-1.5 -right-1.5 size-4 cursor-nwse-resize rounded-full border-2 border-surface bg-primary" aria-label="Resize" />}
                </div>
              )
            })}
            {inArea.length > 0 && unplaced.length === inArea.length && (
              <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted">
                <div>No tables on the {area} plan yet.<br />Press <b>Arrange automatically</b>, or tap tables below to place them one by one.</div>
              </div>
            )}
          </div>
          {unplaced.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Not on the plan</span>
              {unplaced.map((t) => <Button key={t.id} size="sm" variant="secondary" onClick={() => placeOne(t.id)}>+ {t.name}</Button>)}
            </div>
          )}
        </div>
      </Card>

      <Card className="h-fit">
        {sel && selTable && isPlaced(sel) ? (
          <div className="grid gap-4">
            <div className="flex items-center justify-between">
              <div><div className="font-display text-2xl font-extrabold">{selTable.name}</div><div className="text-xs text-muted">{selTable.seats} seats · {selTable.area}</div></div>
              <button type="button" className="text-muted hover:text-ink" onClick={() => setSelected(null)} aria-label="Done"><X className="size-5" /></button>
            </div>
            <Field label="Shape">
              <Segmented value={sel.shape} onChange={(v) => update(sel.id, { shape: v as Place['shape'] })}
                options={[{ value: 'rect', label: <span className="inline-flex items-center gap-1"><Square className="size-3.5" />Square</span> }, { value: 'round', label: <span className="inline-flex items-center gap-1"><Circle className="size-3.5" />Round</span> }]} />
            </Field>
            <Field label={`Width · ${sel.planW}%`}><input type="range" min={3} max={40} step={0.5} value={sel.planW} onChange={(e) => update(sel.id, { planW: Number(e.target.value) })} className="w-full accent-[var(--color-primary)]" /></Field>
            <Field label={`Depth · ${sel.planH}%`}><input type="range" min={3} max={60} step={0.5} value={sel.planH} onChange={(e) => update(sel.id, { planH: Number(e.target.value) })} className="w-full accent-[var(--color-primary)]" /></Field>
            <Button variant="secondary" size="sm" onClick={() => update(sel.id, { planW: sel.planH / 1.5, planH: sel.planH })}>Make it even (square / circle)</Button>
            <Button variant="ghost" size="sm" className="!text-danger" onClick={() => { update(sel.id, { planX: null, planY: null }); setSelected(null) }}>Take off the plan</Button>
          </div>
        ) : (
          <div className="grid gap-2 text-sm text-muted">
            <div className="font-bold text-ink">Tips</div>
            <p>Tap a table to change its shape and size.</p>
            <p>Each area (Main, Patio, Upstairs…) has its own plan. Change a table’s area in its edit popup.</p>
            <p>The POS <b>Tables</b> popup shows this plan with live status: free, occupied, new order, ready.</p>
          </div>
        )}
      </Card>
    </div>
  )
}
