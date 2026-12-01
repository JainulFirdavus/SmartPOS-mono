import type { Limits, SubscriptionStatus } from '@rp/shared'

export type PlanRow = { code: string; name: string; tagline: string; monthly_price: number; yearly_price: number; currency: string; features: string[]; limits: Limits; highlight: boolean; is_public: boolean; sort_order: number }
export type AddonRow = { code: string; name: string; description: string; monthly_price: number; currency: string; features: string[]; limits_delta: Partial<Limits>; per_unit: boolean; is_public: boolean; sort_order: number }
export type SubRow = {
  merchant_id: string; plan_code: string; cycle: 'monthly' | 'yearly'; status: SubscriptionStatus; trial_ends_at: Date | null; current_period_end: Date | null
  grace_days: number; features_add: string[]; features_remove: string[]; limits_override: Partial<Limits>; custom_price: number | null; notes: string | null; created_at: Date; updated_at: Date
}

export const DAY = 86_400_000
