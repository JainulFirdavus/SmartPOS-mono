'use client'

import type { MenuCategory, MenuItem, PublicMenu } from './types'

export type ModifierGroup = { id: string; name: string; minSelect: number; maxSelect: number; modifiers: { id: string; name: string; priceDelta: number; isAvailable: boolean }[] }

export type OrderMenu = PublicMenu & { merchantId?: string; modifierGroups?: ModifierGroup[]; ordering?: { qrOrdering: boolean; crm: boolean } }

export type MenuDish = MenuItem & { modifierGroupIds?: string[] }

export type TableInfo = { token: string; name: string; requireName: boolean; allowTakeaway: boolean; enabled: boolean; crm: boolean }

export type CartLine = { key: string; itemId: string; name: string; qty: number; unit: number; modifierIds: string[]; modifierNames: string[]; note: string }

export type Selected = { item: MenuDish; category: MenuCategory }
