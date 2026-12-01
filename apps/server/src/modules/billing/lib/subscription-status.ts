import { type Limits, UNLIMITED } from '@rp/shared'
import { DAY, type SubRow } from '../billing.types'

/** Status as of now: an expired trial or an unpaid period past its grace days stops the account. */
export function effective(sub: SubRow) {
  const now = Date.now()
  if (sub.status === 'suspended' || sub.status === 'cancelled') return { status: sub.status, active: false }
  if (sub.status === 'trial') {
    const ends = sub.trial_ends_at?.getTime() ?? 0
    return ends > now ? { status: 'trial' as const, active: true } : { status: 'past_due' as const, active: false }
  }
  const end = sub.current_period_end?.getTime()
  if (!end || end > now) return { status: 'active' as const, active: true }
  return { status: 'past_due' as const, active: end + sub.grace_days * DAY > now }
}

export function addLimits(base: Limits, delta: Partial<Limits>, times = 1): Limits {
  const out = { ...base }
  for (const [k, v] of Object.entries(delta) as [keyof Limits, number][]) {
    if (out[k] === UNLIMITED) continue
    out[k] = (out[k] ?? 0) + v * times
  }
  return out
}
