'use client'

export const TILE: Record<string, string> = { sm: 'min-h-24 text-xs', md: 'min-h-32 text-sm', lg: 'min-h-40 text-base', xl: 'min-h-48 text-lg' }

export const ORDER_TYPE_LABEL = { dine_in: 'Dine-in', takeaway: 'Takeaway', delivery: 'Delivery' } as const

type Size = 'sm' | 'md' | 'lg'
/** Widths and sizes for Settings → POS screen (category menu position / size, order panel width). */
export function posLayoutClasses(layout: Record<string, any>) {
  const menuSize: Size = layout.menuSize ?? 'md'
  const cartWidth: Size = layout.cartWidth ?? 'md'
  return {
    menuPos: (layout.menuPosition ?? 'left') as 'left' | 'top' | 'bottom',
    rail: { sm: 'md:w-24', md: 'md:w-28 xl:w-36', lg: 'md:w-40 xl:w-44' }[menuSize] ?? 'md:w-28 xl:w-36',
    chip: { sm: 'px-2.5 py-1.5 text-[11px]', md: 'px-3 py-2 text-xs', lg: 'px-4 py-2.5 text-sm' }[menuSize] ?? 'px-3 py-2 text-xs',
    cart: { sm: 'lg:w-[340px]', md: 'lg:w-[380px] xl:w-[420px]', lg: 'lg:w-[480px]' }[cartWidth] ?? 'lg:w-[380px] xl:w-[420px]',
  }
}
