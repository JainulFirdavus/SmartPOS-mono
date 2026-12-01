'use client'

import { type DeviceType } from '@rp/shared/features'

export type Device = { id: string; type: DeviceType; name: string; outletName: string; isActive: boolean; pairedAt: string; lastSeenAt: string | null; userAgent: string | null }

export type Code = { code: string; type: DeviceType; name: string; expiresAt: string }
