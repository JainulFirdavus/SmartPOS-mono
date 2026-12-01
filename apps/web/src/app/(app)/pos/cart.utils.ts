'use client'

import { round2 } from '@rp/shared/money'
import type { MenuItem } from './cart.types'

export const salePrice = (i: Pick<MenuItem, 'price' | 'discountPercent'>) => (i.discountPercent ? round2((i.price * (100 - i.discountPercent)) / 100) : Number(i.price))
