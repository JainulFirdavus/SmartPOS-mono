import { z } from 'zod'

export const email = z.string().trim().toLowerCase().email('Enter a valid email')
export const password = z.string().min(8, 'Use at least 8 characters')
export const pin = z.string().regex(/^\d{4,6}$/, 'PIN must be 4 to 6 digits')
export const deviceType = z.enum(['POS', 'MOBILE_POS', 'KIOSK', 'KDS', 'ODS', 'DISPLAY'])

export const staffBody = z.object({
  name: z.string().trim().min(2).max(60),
  email: email.optional().or(z.literal('').transform(() => undefined)),
  phone: z.string().max(30).optional(),
  password: password.optional().or(z.literal('').transform(() => undefined)),
  pin: pin.optional().or(z.literal('').transform(() => undefined)),
  role: z.enum(['owner', 'manager', 'cashier', 'waiter', 'kitchen']),
  outletId: z.string().uuid().nullish(),
  color: z.string().max(20).optional(),
  isActive: z.boolean().optional(),
})
