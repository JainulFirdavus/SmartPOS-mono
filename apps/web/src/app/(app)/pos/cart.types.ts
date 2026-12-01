'use client'


export type MenuItem = { id: string; name: string; price: number; priceMax: number | null; discountPercent: number | null; emoji: string; imageUrl: string | null; isAvailable: boolean; trackStock: boolean; stock: number; modifierGroupIds: string[]; categoryId: string | null; sku: string | null; isPopular: boolean }

export type ModGroup = { id: string; name: string; minSelect: number; maxSelect: number; modifiers: { id: string; name: string; priceDelta: number; isAvailable: boolean }[] }

export type CartLine = { key: string; itemId?: string; name: string; unit: number; qty: number; modifierIds: string[]; modifierNames: string[]; note: string; custom?: boolean; emoji?: string }

export type Settings = Record<string, any> & { currency: string; taxRate: number; taxLabel: string; serviceChargeRate: number; cashRounding: boolean; paymentMethods: Record<string, boolean>; printer: Record<string, any>; posLayout: Record<string, any> }
