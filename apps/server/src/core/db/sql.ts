export const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)
export const camel = (s: string) => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase())

/** Builds "SET a = $2, b = $3" from a partial object, mapping camelCase keys to snake_case columns. */
export function updateSet(data: Record<string, unknown>, startIndex = 1, columnMap: Record<string, string> = {}) {
  const entries = Object.entries(data).filter(([, v]) => v !== undefined)
  const sql = entries.map(([k], i) => `${columnMap[k] ?? snake(k)} = $${startIndex + i}`).join(', ')
  return { sql, values: entries.map(([, v]) => (v !== null && typeof v === 'object' && !(v instanceof Date) && !Array.isArray(v) ? JSON.stringify(v) : v)), count: entries.length }
}

/** Converts a row's snake_case keys to camelCase for API responses. */
export function toCamel(row: Record<string, unknown> | null | undefined): any {
  if (!row) return row
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(row)) out[camel(k)] = v
  return out
}
export const rowsToCamel = (rows: Record<string, unknown>[]): any[] => rows.map((r) => toCamel(r))
