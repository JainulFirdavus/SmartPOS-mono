import { badRequest } from '../../../core'

/** Report period from ?from=&to=&tz= (defaults to today in the restaurant's time zone). */
export function parseRange(q: { from?: string; to?: string; tz?: string }, defaultTz: string) {
  const now = new Date()
  let tz = q.tz || defaultTz
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
  } catch {
    tz = defaultTz
  }
  const startOfToday = new Date(new Date().toLocaleString('en-US', { timeZone: tz }))
  startOfToday.setHours(0, 0, 0, 0)
  const offset = new Date(now.toLocaleString('en-US', { timeZone: tz })).getTime() - now.getTime()
  const from = q.from ? new Date(q.from) : new Date(startOfToday.getTime() - offset)
  const to = q.to ? new Date(q.to) : now
  if (isNaN(+from) || isNaN(+to) || from > to) throw badRequest('Invalid date range')
  return { from, to, tz }
}

/** SQL filter for invoices that count as sales. */
export const PAID = "status = 'paid'"
