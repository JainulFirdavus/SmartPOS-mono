'use client'

/**
 * Floor plan shared by the portal editor and the POS tables popup. Each area ("Main", "Patio"…) is a 3:2 floor;
 * a table's place is in percent of that floor, so the plan keeps its shape on any screen size.
 */
export type PlanPlace = { planX: number | null; planY: number | null; planW: number; planH: number; shape: 'rect' | 'round' }

export const PLAN_ASPECT = 3 / 2
/** Floor background: a light dot grid so tables are easy to line up. */
export const PLAN_FLOOR_STYLE = {
  aspectRatio: '3 / 2',
  containerType: 'inline-size',
  backgroundImage: 'radial-gradient(circle, color-mix(in srgb, var(--color-ink) 14%, transparent) 1px, transparent 1.2px)',
  backgroundSize: '2.5% 3.75%',
} as const

export const isPlaced = (t: Pick<PlanPlace, 'planX' | 'planY'>) => t.planX != null && t.planY != null

/** Table name size follows the floor width (container query units), within readable limits. */
export const planFont = (t: Pick<PlanPlace, 'planW' | 'planH'>) => `clamp(10px, ${Math.min(t.planW, t.planH / PLAN_ASPECT) * 0.32}cqw, 28px)`

/** Places tables in rows (used for "Arrange automatically" and for tables not placed yet). */
export function gridPlaces<T extends PlanPlace>(tables: T[]): (T & { planX: number; planY: number })[] {
  const cols = Math.max(4, Math.ceil(Math.sqrt(tables.length * PLAN_ASPECT)))
  const cell = 100 / cols
  const rows = Math.ceil(tables.length / cols) || 1
  const rowH = Math.min(100 / rows, cell * PLAN_ASPECT)
  return tables.map((t, i) => {
    const w = Math.min(t.planW, cell * 0.8)
    const h = Math.min(t.planH, rowH * 0.8)
    return { ...t, planW: w, planH: h, planX: round1((i % cols) * cell + (cell - w) / 2), planY: round1(Math.floor(i / cols) * rowH + (rowH - h) / 2) }
  })
}

export const round1 = (n: number) => Math.round(n * 10) / 10
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
