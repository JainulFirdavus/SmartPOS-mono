'use client'

import { type Channel, type Entitlements } from '@rp/shared/features'
import type { MenuItem, ModGroup, Settings } from './cart.types'

export type Category = { id: string; name: string; emoji: string; color?: string; items: MenuItem[] }

export type Menu = { restaurant: { name: string; logoUrl: string | null; accentColor: string }; categories: Category[]; modifierGroups: ModGroup[] }

export type OrderItem = { id: string; name: string; qty: number; unitPrice: number; total: number; modifiers: { name: string }[]; note: string | null; kdsDone: boolean }

export type Order = { id: string; number: string; channel: Channel; type: string; status: string; tableName: string | null; customerName: string | null; note: string | null; createdAt: string; createdBy: string; items: OrderItem[]; subtotal: number }

export type Bill = { id: string; label: string; type: 'dine_in' | 'takeaway' | 'delivery'; tableId: string | null; guests: number; version: number; subtotal: number; itemCount: number; openedAt: string; orders: Order[]; customerName?: string | null; isSplit: boolean }

export type Boot = { outletId: string; settings: Settings; bills: Bill[]; pendingOrders: Order[]; entitlements: Entitlements; shift: any }

export type OrderType = Bill['type']
/** A waiter call or bill request from a guest's phone. */
export type TableCall = { id: string; tableName: string; reason: string; at: string }
/** Which popup is open on the register. */
export type PosModal = null | 'tables' | 'incoming' | 'custom' | 'discount' | 'pay' | 'shift' | 'menu' | 'bills' | 'merge' | 'move' | 'split' | 'cancel'
