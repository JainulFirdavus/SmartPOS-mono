import type { FastifyRequest } from 'fastify'
import { forbidden, publish, rooms, slugify, unauthorized } from '../../../core'
import { createSubscription, removeMerchantBilling } from '../../billing/billing.api'
import { createRestaurant, removeMerchantCatalog } from '../../catalog/catalog.api'
import { removeMerchantOrders, setupMerchantOrders } from '../../orders/orders.api'
import { db } from '../identity.db'
import { audit } from './audit'
import { hashSecret } from './secrets'
import type { UserRow } from './users'
import crypto from 'node:crypto'

/** Signing in is refused for removed or suspended restaurants. */
export async function merchantStatus(mid: string) {
  const m = await db.maybeOne<{ status: string }>('SELECT status FROM merchants WHERE id = $1', [mid])
  if (!m) throw unauthorized('This restaurant account no longer exists')
  if (m.status === 'suspended') throw forbidden('This restaurant account is suspended. Please contact support.')
}

export async function uniqueSlug(name: string) {
  const base = slugify(name)
  for (let i = 0; i < 50; i++) {
    const slug = i === 0 ? base : `${base}-${i + 1}`
    const taken = await db.maybeOne('SELECT 1 FROM merchants WHERE slug = $1', [slug])
    if (!taken) return slug
  }
  return `${base}-${crypto.randomBytes(3).toString('hex')}`
}

export type NewMerchant = {
  restaurantName: string
  ownerName: string
  email: string
  password: string
  phone?: string
  planCode?: string
  cycle?: 'monthly' | 'yearly'
  status?: 'trial' | 'active'
  address?: string
}

/**
 * Creates a merchant with its first outlet and owner, then asks the billing, catalog and orders modules to set up their side.
 * If any module fails the merchant is removed again so a retry starts clean.
 */
export async function createMerchant(input: NewMerchant, req: FastifyRequest | null) {
  const email = input.email.trim().toLowerCase()
  if (await db.maybeOne('SELECT 1 FROM users WHERE lower(email) = $1', [email])) {
    throw Object.assign(new Error('An account with this email already exists. Sign in instead.'), { statusCode: 409 })
  }
  const slug = await uniqueSlug(input.restaurantName)
  const passwordHash = await hashSecret(input.password)
  const created = await db.tx(async (t) => {
    const merchant = await t.one<{ id: string; slug: string; name: string }>(
      'INSERT INTO merchants (slug, name, email, phone, address) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [slug, input.restaurantName.trim(), email, input.phone ?? null, input.address ?? null],
    )
    const outlet = await t.one<{ id: string }>('INSERT INTO outlets (merchant_id, name, address, phone) VALUES ($1,$2,$3,$4) RETURNING *', [merchant.id, 'Main outlet', input.address ?? null, input.phone ?? null])
    const owner = await t.one<UserRow>(
      "INSERT INTO users (merchant_id, name, email, phone, password_hash, role) VALUES ($1,$2,$3,$4,$5,'owner') RETURNING *",
      [merchant.id, input.ownerName.trim(), email, input.phone ?? null, passwordHash],
    )
    return { merchant, outlet, owner }
  })

  try {
    await createSubscription({ merchantId: created.merchant.id, planCode: input.planCode ?? 'premium', cycle: input.cycle ?? 'monthly', status: input.status ?? 'trial' })
    await createRestaurant({ merchantId: created.merchant.id, slug, name: created.merchant.name })
    await setupMerchantOrders({ merchantId: created.merchant.id, outletId: created.outlet.id, storeName: created.merchant.name, address: input.address ?? '', phone: input.phone ?? '' })
  } catch (err) {
    await db.query('DELETE FROM merchants WHERE id = $1', [created.merchant.id])
    await Promise.allSettled([
      removeMerchantBilling(created.merchant.id),
      removeMerchantCatalog(created.merchant.id),
      removeMerchantOrders(created.merchant.id),
    ])
    throw err
  }

  await audit(req, 'merchant.created', { merchantId: created.merchant.id, target: created.merchant.name, meta: { plan: input.planCode, slug } })
  await publish('merchant.created', { merchantId: created.merchant.id, name: created.merchant.name, slug }, [rooms.superAdmin()])
  return created
}
