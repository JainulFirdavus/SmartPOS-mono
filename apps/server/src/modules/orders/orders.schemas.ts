import { z } from 'zod'

/** A cart line from a POS, kiosk or guest phone. Prices are never trusted: the catalog prices every line. */
export const line = z.object({
  itemId: z.string().optional(),
  qty: z.number().int().min(1).max(999),
  modifierIds: z.array(z.string()).max(30).optional(),
  note: z.string().max(200).nullish(),
  custom: z.boolean().optional(),
  name: z.string().max(80).optional(),
  price: z.number().optional(),
})
export const lines = z.array(line).min(1, 'Add at least one item').max(200)

export const appearanceSchema = z.object({
  style: z.enum(['aurora', 'classic']),
  mode: z.enum(['light', 'dark', 'system']),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #f97316'),
})

export const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #f97316')
export const viewSchema = z.object({ layout: z.enum(['grid', 'list']), grid: z.enum(['compact', 'standard', 'large']) })
export const kdsSchema = z.object({
  colorBy: z.enum(['type', 'channel', 'station', 'off']),
  itemFlow: z.enum(['start_done', 'done_only']).default('start_done'),
  types: z.object({ dine_in: hex, takeaway: hex, delivery: hex }),
  channels: z.object({ POS: hex, QR: hex, KIOSK: hex, MOBILE: hex }),
  stations: z.array(z.object({
    key: z.string().regex(/^[a-z0-9][a-z0-9-]{0,29}$/, 'Station keys use lower-case letters, numbers and dashes'),
    name: z.string().trim().min(1, 'Give every station a name').max(30),
    color: hex,
  })).min(1, 'Keep at least one kitchen station').max(20)
    .refine((list) => new Set(list.map((x) => x.key)).size === list.length, 'Two stations have the same name'),
  showPayment: z.boolean().default(true),
  odsShowPayment: z.boolean().default(false),
  kdsView: viewSchema.default({ layout: 'grid', grid: 'standard' }),
  odsView: viewSchema.default({ layout: 'grid', grid: 'standard' }),
})

/** Restaurant portal → Settings: everything a restaurant can change (each key optional). */
export const settingsBody = z.object({
  storeName: z.string().trim().min(1).max(80), address: z.string().max(300), phone: z.string().max(30), currency: z.string().length(3).toUpperCase(), timezone: z.string().max(60),
  taxRate: z.number().min(0).max(100), taxLabel: z.string().trim().min(1).max(20), taxNumber: z.string().max(40), serviceChargeRate: z.number().min(0).max(100), cashRounding: z.boolean(),
  paymentMethods: z.object({ cash: z.boolean(), card: z.boolean(), qr: z.boolean(), online: z.boolean().optional() }).refine((m) => m.cash || m.card || m.qr, 'Turn on at least one payment method'),
  duitnowQrImage: z.string().max(1_500_000), receiptFooter: z.string().max(200), ticker: z.string().max(400), defaultOrderType: z.enum(['dine_in', 'takeaway']),
  qrAutoAccept: z.boolean(), qrRequireName: z.boolean(), qrAllowTakeaway: z.boolean(), kioskDineIn: z.boolean(), kioskAutoAccept: z.boolean(),
  kioskQuickNotes: z.array(z.string().trim().min(1).max(40)).max(16),
  /** POS custom item quick picks: a name, and a price when it is always the same (then one tap adds it). */
  customPresets: z.array(z.object({ name: z.string().trim().min(1).max(40), price: z.number().min(0).max(1_000_000).nullish() })).max(30),
  kioskLayout: z.object({
    theme: z.object({ style: z.enum(['classic', 'aurora']), mode: z.enum(['light', 'dark']), accent: z.union([hex, z.literal('')]) }).partial(),
    font: z.enum(['brand', 'modern', 'rounded', 'elegant', 'bold']),
    autoFit: z.boolean(),
    scale: z.number().int().min(70).max(140),
    columns: z.enum(['auto', '2', '3', '4', '5', '6']),
    cardSize: z.enum(['sm', 'md', 'lg']),
    cardImage: z.enum(['wide', 'square', 'none']),
    cardDescription: z.boolean(),
    corners: z.enum(['sharp', 'soft', 'round']),
    categoryNav: z.enum(['side', 'top']),
    categoryImages: z.boolean(),
    popup: z.enum(['center', 'sheet', 'full']),
    popupImage: z.boolean(),
    attractOffers: z.boolean(),
    menuOffers: z.boolean(),
  }).partial(), // missing keys fall back to KIOSK_LAYOUT_DEFAULTS when read
  posTheme: z.enum(['service', 'midnight', 'forest', 'ember', 'pearl', 'sky', 'sunrise']),
  posLayout: z.object({
    // grid = tiles with photo and price; list = rows; names = "Name grid": name-only tiles, every category in one scroll.
    view: z.enum(['grid', 'list', 'names']), tileSize: z.enum(['sm', 'md', 'lg', 'xl']), showStock: z.boolean(), showImages: z.boolean(),
    menuPosition: z.enum(['left', 'top', 'bottom']).default('left'), menuSize: z.enum(['sm', 'md', 'lg']).default('md'), cartWidth: z.enum(['sm', 'md', 'lg']).default('md'),
    /* Name grid options */
    namesColumns: z.number().int().min(0).max(12).optional(), // 0 = fit as many as the screen allows
    namesShowPrice: z.boolean().optional(),
    namesColor: z.enum(['none', 'category']).optional(), // tint tiles with their category's colour
    namesHeaders: z.boolean().optional(), // category title above each group
    namesFont: z.enum(['normal', 'bold']).optional(),
    /* On-screen keyboard for touch screens: off, only on touch screens, or always (each device can override it) */
    keyboard: z.enum(['off', 'touch', 'on']).optional(),
    keyboardSize: z.enum(['sm', 'md', 'lg']).optional(),
  }),
  // glassPopups: frosted-glass popups and dialogs on the portal, POS and kiosk (off unless the restaurant turns it on).
  appearance: z.object({ admin: appearanceSchema, pos: appearanceSchema, glassPopups: z.boolean().optional() }),
  kds: kdsSchema,
  printer: z.object({ mode: z.enum(['browser', 'network', 'bluetooth', 'usb']), width: z.union([z.literal(58), z.literal(80)]), autoPrint: z.boolean(), openDrawerOnCash: z.boolean(), drawerPin: z.union([z.literal(0), z.literal(1)]), host: z.string().max(255), port: z.number().int().min(1).max(65535), kitchenMode: z.enum(['none', 'network', 'browser']), kitchenHost: z.string().max(255), kitchenPort: z.number().int().min(1).max(65535) }),
  loyalty: z.object({ enabled: z.boolean(), pointsPerCurrency: z.number().min(0).max(100), redeemValue: z.number().min(0).max(100) }),
}).partial()
