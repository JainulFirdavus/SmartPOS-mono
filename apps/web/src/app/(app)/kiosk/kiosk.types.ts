'use client'

import type { ModGroup, MenuItem } from '../pos/cart.types'

export type Menu = { restaurant: { name: string; logoUrl: string | null; accentColor: string; kioskHeadline: string; kioskImageUrl: string | null; coverImageUrl: string | null; currency: string }; categories: { id: string; name: string; emoji: string; imageUrl: string | null; items: (MenuItem & { description: string | null })[] }[]; modifierGroups: ModGroup[]; promotions: Promo[] }

export type Promo = { id: string; title: string; description: string | null; discountLabel: string; promoCode: string | null; imageUrl: string | null; emoji: string; color: string }

export type Line = { key: string; itemId: string; name: string; unit: number; qty: number; modifierIds: string[]; modifierNames: string[]; note: string; emoji: string; imageUrl: string | null }

export type KioskDish = Menu['categories'][number]['items'][number] & { isSpicy?: boolean; isVegetarian?: boolean; isChefSpecial?: boolean }

export type Step = 'attract' | 'menu' | 'review' | 'done'

export type KioskRestaurant = Menu['restaurant']
export type KioskCategory = Menu['categories'][number]
/** The order the kiosk just placed (shown on the "done" screen). */
export type PlacedOrder = { number: string; status: string; total: number }
