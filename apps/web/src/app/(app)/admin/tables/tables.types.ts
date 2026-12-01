'use client'


export type Table = { id: string; name: string; area: string; seats: number; qrToken: string; rfidUid: string | null; isActive: boolean; billId: string | null; billTotal: number; guests: number | null; pendingOrders: number }
