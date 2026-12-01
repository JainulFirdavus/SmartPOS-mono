'use client'

import { type FeatureKey, type Limits } from '@rp/shared/features'

export type Plan = { code: string; name: string; tagline: string; monthlyPrice: number; yearlyPrice: number; currency: string; features: FeatureKey[]; limits: Limits; highlight: boolean; isPublic: boolean; sortOrder: number }

export type Addon = { code: string; name: string; description: string; monthlyPrice: number; currency: string; features: FeatureKey[]; limitsDelta: Partial<Limits>; perUnit: boolean; isPublic: boolean; sortOrder: number }
