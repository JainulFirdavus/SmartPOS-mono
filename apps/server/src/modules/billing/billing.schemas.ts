import { FEATURE_KEYS, type FeatureKey } from '@rp/shared'
import { z } from 'zod'

export const addonList = z.array(z.object({ code: z.string(), quantity: z.number().int().min(1).max(99).default(1) })).max(20)

export const limitsSchema = z.object({ pos_terminals: z.number().int().min(-1), kiosks: z.number().int().min(-1), kds_screens: z.number().int().min(-1), outlets: z.number().int().min(-1), staff: z.number().int().min(-1) })
export const featureList = z.array(z.enum(FEATURE_KEYS as [FeatureKey, ...FeatureKey[]]))
export const planSchema = z.object({ name: z.string().trim().min(2).max(40), tagline: z.string().max(160), monthlyPrice: z.number().min(0), yearlyPrice: z.number().min(0), currency: z.string().length(3), features: featureList, limits: limitsSchema, highlight: z.boolean(), isPublic: z.boolean(), sortOrder: z.number().int() })

export const addonSchema = z.object({ name: z.string().trim().min(2).max(60), description: z.string().max(300), monthlyPrice: z.number().min(0), currency: z.string().length(3), features: featureList, limitsDelta: limitsSchema.partial(), perUnit: z.boolean(), isPublic: z.boolean(), sortOrder: z.number().int() })
