'use client'


export type Dish = {
  id: string; categoryId: string | null; name: string; description: string | null; price: number; priceMax: number | null; priceUnit: 'ITEM' | 'SET' | 'PIECE'; cost: number; sku: string | null
  imageUrl: string | null; emoji: string; tags: string[]; isAvailable: boolean; isChefSpecial: boolean; isSpicy: boolean; isPopular: boolean; isVegetarian: boolean; discountPercent: number | null
  channels: string[]; station: string; trackStock: boolean; stock: number; lowStock: number; modifierGroupIds: string[]
}

export type Category = { id: string; name: string; description: string | null; imageUrl: string | null; emoji: string; color: string; isVisible: boolean; items: Dish[] }

export type MenuData = { categories: Category[]; modifierGroups: { id: string; name: string; minSelect: number; maxSelect: number; modifiers: { name: string }[] }[] }
