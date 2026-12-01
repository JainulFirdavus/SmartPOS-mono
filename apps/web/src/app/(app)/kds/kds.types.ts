'use client'

import { type Channel } from '@rp/shared/features'

export type Item = { id: string; name: string; qty: number; modifiers: { name: string }[]; note: string | null; kdsDone: boolean; station: string; kdsStartedAt: string | null; kdsStartedBy: string | null; kdsDoneAt: string | null; kdsDoneBy: string | null }

export type Ticket = { id: string; number: string; channel: Channel; type: string; status: string; tableName: string | null; customerName: string | null; note: string | null; createdAt: string; acceptedAt: string | null; kitchenStartedAt: string | null; readyAt: string | null; paid?: boolean; items: Item[] }
