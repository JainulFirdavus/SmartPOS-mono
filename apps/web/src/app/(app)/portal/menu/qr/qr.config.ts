'use client'


export type Device = 'phone' | 'tablet' | 'desktop'

export const FRAME: Record<Device, string> = {
  phone: 'w-[360px] rounded-[44px] border-[10px]',
  tablet: 'w-[620px] max-w-full rounded-[32px] border-[12px]',
  desktop: 'w-full rounded-2xl border-[6px]',
}
