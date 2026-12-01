'use client'


export const DEFAULT_QUICK_NOTES = ['Less spicy', 'Extra spicy', 'No onion', 'No garlic', 'Less oil', 'Less sugar', 'No ice', 'Sauce on the side']

export const IDLE_MS = 90_000

export const CARD_MIN = { sm: 11, md: 14, lg: 18 } as const

export const RADIUS = { sharp: ['0.375rem', '0.625rem'], soft: ['1rem', '1.25rem'], round: ['1.75rem', '2.5rem'] } as const

/** Kitchen note chips on the review screen, by order type. */
export const ORDER_NOTE_CHIPS = {
  takeaway: ['Cutlery please', 'No cutlery', 'Extra sauce', 'Pack drinks separately'],
  dine_in: ['Serve all together', 'Kids’ plates please', 'Extra plates'],
} as const
