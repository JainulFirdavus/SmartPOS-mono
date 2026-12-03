'use client'


import type { PlanPlace } from '@/components/floor-plan'

export type Table = PlanPlace & { id: string; name: string; area: string; seats: number; qrToken: string; rfidUid: string | null; isActive: boolean; billId: string | null; billTotal: number; guests: number | null; pendingOrders: number }

/** A registered RFID tab card (Restaurant portal → Tables → RFID cards). */
export type RfidCard = { id: string; uid: string; label: string; color: string; isActive: boolean; billId: string | null; billTotal: number; openedAt: string | null }
