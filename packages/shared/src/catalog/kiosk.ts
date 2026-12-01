/* ---- Kiosk screen look (Admin → Settings → Kiosk screen) ---- */

export type KioskLayout = {
  /** Classic / Aurora, light / dark; accent '' = the brand colour from QR menu design. */
  theme: { style: 'classic' | 'aurora'; mode: 'light' | 'dark'; accent: string }
  font: 'brand' | 'modern' | 'rounded' | 'elegant' | 'bold'
  /** Size everything to the screen it runs on (a 10" tablet and a 32" kiosk both look right). */
  autoFit: boolean
  /** Extra size on top, in percent (70–140). */
  scale: number
  columns: 'auto' | '2' | '3' | '4' | '5' | '6'
  /** Card width when columns are automatic. */
  cardSize: 'sm' | 'md' | 'lg'
  cardImage: 'wide' | 'square' | 'none'
  cardDescription: boolean
  corners: 'sharp' | 'soft' | 'round'
  categoryNav: 'side' | 'top'
  categoryImages: boolean
  popup: 'center' | 'sheet' | 'full'
  popupImage: boolean
  attractOffers: boolean
  menuOffers: boolean
}
export const KIOSK_LAYOUT_DEFAULTS: KioskLayout = {
  theme: { style: 'classic', mode: 'light', accent: '' },
  font: 'brand',
  autoFit: true,
  scale: 100,
  columns: 'auto',
  cardSize: 'md',
  cardImage: 'wide',
  cardDescription: false,
  corners: 'round',
  categoryNav: 'side',
  categoryImages: true,
  popup: 'center',
  popupImage: true,
  attractOffers: true,
  menuOffers: true,
}
export function kioskLayout(v: Partial<KioskLayout> | null | undefined): KioskLayout {
  return { ...KIOSK_LAYOUT_DEFAULTS, ...v, theme: { ...KIOSK_LAYOUT_DEFAULTS.theme, ...v?.theme } }
}
