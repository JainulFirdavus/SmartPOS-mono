import type { Channel } from '@rp/shared'
import type { FastifyRequest } from 'fastify'
import { actorName, badRequest } from '../../../core'
import { getMerchantWithOutlets } from '../../identity/identity.api'
import { db } from '../orders.db'

/** The outlet a request acts on: the staff session's / device's outlet, else the restaurant's first outlet. */
export async function outletOf(req: FastifyRequest) {
  const a = req.auth!
  const q = (req.query as { outletId?: string })?.outletId
  if (a.typ === 'device') return a.oid
  if (a.oid) return a.oid
  if (q) return q
  const row = await db.maybeOne<{ outlet_id: string }>('SELECT outlet_id FROM tables WHERE merchant_id = $1 LIMIT 1', [a.mid])
  if (row) return row.outlet_id
  const merchant = await getMerchantWithOutlets(a.mid!)
  if (!merchant.outlets[0]) throw badRequest('Create an outlet first')
  return merchant.outlets[0].id
}

/**
 * Which branch an admin view shows. A session bound to an outlet (branch manager, staff on a device, the device itself)
 * always sees its own branch; anyone else may pick one with ?outletId= or get every branch (null).
 */
export function branchOf(req: FastifyRequest): string | null {
  const a = req.auth!
  if (a.oid) return a.oid
  const q = (req.query as { outletId?: string })?.outletId
  if (!q) return null
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(q)) throw badRequest('Unknown outlet')
  return q
}

export const channelOf = (req: FastifyRequest): Channel => {
  const a = req.auth!
  if (a.typ === 'device') return a.dtype === 'KIOSK' ? 'KIOSK' : a.dtype === 'MOBILE_POS' ? 'MOBILE' : 'POS'
  return (req.headers['x-device-type'] === 'MOBILE_POS' ? 'MOBILE' : 'POS')
}

export const userRef = (req: FastifyRequest) => {
  const a = req.auth!
  return { id: a.typ === 'user' ? a.sub : null, name: actorName(req) }
}

/** Bills among `ids` that are paid (closed by a checkout). */
export async function paidBills(ids: (string | null | undefined)[]) {
  const list = [...new Set(ids.filter(Boolean))] as string[]
  if (!list.length) return new Set<string>()
  const rows = await db.query<{ id: string }>("SELECT id FROM bills WHERE id = ANY($1::uuid[]) AND status = 'closed'", [list])
  return new Set(rows.map((r) => r.id))
}
