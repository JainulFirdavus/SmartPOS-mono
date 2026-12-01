

export type ItemRow = Record<string, any> & { id: string; category_id: string | null; price: number; discount_percent: number | null; channels: string[] }
export type GroupRow = { id: string; name: string; min_select: number; max_select: number; sort_order: number; modifiers: { id: string; name: string; priceDelta: number; isAvailable: boolean }[] }

export type ResolvedLine = { itemId: string; name: string; categoryId: string | null; qty: number; basePrice: number; unitPrice: number; modifiers: { id: string; name: string; priceDelta: number }[]; total: number; cost: number; station: string; trackStock: boolean; note: string | null }
