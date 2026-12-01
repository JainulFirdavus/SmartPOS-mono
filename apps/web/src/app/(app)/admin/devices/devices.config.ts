'use client'

import { ChefHat, Monitor, ScreenShare, Smartphone, Tablet, Tv } from 'lucide-react'
import { type DeviceType } from '@rp/shared/features'

export const ICON: Record<DeviceType, typeof Monitor> = { POS: Monitor, MOBILE_POS: Smartphone, KIOSK: Tablet, KDS: ChefHat, ODS: Tv, DISPLAY: ScreenShare }
