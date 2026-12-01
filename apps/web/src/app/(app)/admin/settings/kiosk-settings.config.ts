'use client'

import { type KioskLayout } from '@rp/shared/features'

// Labels only — the fonts themselves load on the kiosk page (kiosk/fonts.ts), not in the admin.
export const FONTS: Record<KioskLayout['font'], string> = { brand: 'Brand (Sora & Jakarta)', modern: 'Modern (Inter)', rounded: 'Friendly (Nunito)', elegant: 'Elegant (Playfair)', bold: 'Bold (Poppins)' }

export const DEVICES = {
  portrait: { label: 'Kiosk 1080×1920', w: 1080, h: 1920 },
  landscape: { label: 'Landscape 1920×1080', w: 1920, h: 1080 },
  tablet: { label: 'Tablet 1280×800', w: 1280, h: 800 },
  ipad: { label: 'iPad 820×1180', w: 820, h: 1180 },
} as const

export type Device = keyof typeof DEVICES

export type Screen = 'attract' | 'menu' | 'dish' | 'review'
