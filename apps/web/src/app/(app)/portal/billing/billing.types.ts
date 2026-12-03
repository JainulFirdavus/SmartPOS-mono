'use client'

import { type Limits } from '@rp/shared/features'

export type Plan = { code: string; name: string; tagline: string; monthlyPrice: number; yearlyPrice: number; currency: string; features: string[]; limits: Limits; highlight: boolean }

export type Addon = { code: string; name: string; description: string; monthlyPrice: number; currency: string; perUnit: boolean }
