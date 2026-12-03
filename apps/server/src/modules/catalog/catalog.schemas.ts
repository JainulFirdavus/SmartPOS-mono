import { z } from 'zod'

/** Menu look and kiosk welcome screen (Restaurant portal → Menu → Design). */
export const appearance = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().max(500).nullable(),
  logoUrl: z.string().max(2000).nullable(),
  coverImageUrl: z.string().max(2000).nullable(),
  coverImageEnabled: z.boolean(),
  menuHeaderImageUrl: z.string().max(2000).nullable(),
  menuHeaderImageEnabled: z.boolean(),
  menuBackgroundUrl: z.string().max(2000).nullable(),
  menuBackgroundImageEnabled: z.boolean(),
  menuBackgroundOpacity: z.number().min(0).max(1),
  dishLayout: z.enum(['LIST', 'GRID', 'COMPACT']),
  dishGridColumns: z.union([z.literal(2), z.literal(3)]),
  categoryPosition: z.enum(['TOP', 'BOTTOM', 'SIDE']),
  categoryStyle: z.enum(['PILL', 'CIRCLE']),
  categoryImages: z.boolean(),
  menuFontSize: z.enum(['SMALL', 'MEDIUM', 'LARGE']),
  dishImageSize: z.enum(['SMALL', 'MEDIUM', 'LARGE']),
  featuredCardStyle: z.enum(['CARD', 'OVERLAY', 'ROUND']),
  featuredCardSize: z.enum(['XSMALL', 'SMALL', 'MEDIUM']),
  menuTheme: z.enum(['CLASSIC', 'AURORA', 'GRAPHIC']),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #f97316'),
  currency: z.string().length(3).toUpperCase(),
  published: z.boolean(),
  kioskHeadline: z.string().max(80),
  kioskImageUrl: z.string().max(2000).nullable(),
}).partial()

export const categoryBody = z.object({ name: z.string().trim().min(1).max(60), description: z.string().max(300).nullish(), imageUrl: z.string().max(2000).nullish(), emoji: z.string().max(8).optional(), color: z.string().max(20).optional(), sortOrder: z.number().int().optional(), isVisible: z.boolean().optional() })

export const itemBody = z.object({
  categoryId: z.string().uuid().nullish(),
  name: z.string().trim().min(1).max(80),
  description: z.string().max(500).nullish(),
  price: z.number().min(0).max(1_000_000),
  priceMax: z.number().min(0).nullish(),
  priceUnit: z.enum(['ITEM', 'SET', 'PIECE']).optional(),
  cost: z.number().min(0).optional(),
  sku: z.string().max(40).nullish(),
  barcode: z.string().max(60).nullish(),
  imageUrl: z.string().max(2000).nullish(),
  emoji: z.string().max(8).optional(),
  color: z.string().max(20).optional(),
  tags: z.array(z.string().max(30)).max(10).optional(),
  isAvailable: z.boolean().optional(),
  isChefSpecial: z.boolean().optional(),
  isSpicy: z.boolean().optional(),
  isPopular: z.boolean().optional(),
  isVegetarian: z.boolean().optional(),
  discountPercent: z.number().int().min(0).max(100).nullish(),
  channels: z.array(z.enum(['POS', 'QR', 'KIOSK'])).optional(),
  station: z.string().trim().max(30).optional(),
  trackStock: z.boolean().optional(),
  stock: z.number().int().optional(),
  lowStock: z.number().int().min(0).optional(),
  sortOrder: z.number().int().optional(),
  modifierGroupIds: z.array(z.string().uuid()).max(20).optional(),
})

export const groupBody = z.object({ name: z.string().trim().min(1).max(60), minSelect: z.number().int().min(0).max(20), maxSelect: z.number().int().min(1).max(20), sortOrder: z.number().int().optional(), modifiers: z.array(z.object({ id: z.string().uuid().optional(), name: z.string().trim().min(1).max(60), priceDelta: z.number().min(-10000).max(10000), isAvailable: z.boolean().optional() })).max(50) })

export const promoBody = z.object({ title: z.string().trim().min(2).max(80), description: z.string().max(500).nullish(), discountLabel: z.string().max(40).optional(), promoCode: z.string().max(30).nullish(), imageUrl: z.string().max(2000).nullish(), emoji: z.string().max(8).optional(), color: z.string().max(20).optional(), showOnMenu: z.boolean().optional(), showOnDisplay: z.boolean().optional(), showOnKiosk: z.boolean().optional(), startsAt: z.coerce.date().nullish(), endsAt: z.coerce.date().nullish(), isActive: z.boolean().optional(), sortOrder: z.number().int().optional() })

export const resolveBody = z.object({
  merchantId: z.string().uuid(),
  channel: z.enum(['POS', 'QR', 'KIOSK', 'MOBILE']),
  lines: z.array(z.object({ itemId: z.string(), qty: z.number().int().min(1).max(999), modifierIds: z.array(z.string()).max(30).default([]), note: z.string().max(200).nullish() })).min(1).max(200),
})

export const stockLines = z.object({ merchantId: z.string().uuid(), lines: z.array(z.object({ itemId: z.string().uuid(), qty: z.number().int() })) })

export const groupBodyForImport = z.object({ name: z.string(), minSelect: z.number().int(), maxSelect: z.number().int(), modifiers: z.array(z.object({ name: z.string(), priceDelta: z.number() })) })
