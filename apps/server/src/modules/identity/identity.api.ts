import { notFound, rowsToCamel, toCamel } from '../../core'
import { db } from './identity.db'
import { audit } from './lib/audit'

/**
 * What other modules may ask of identity. In the microservice version these were /internal/* HTTP calls;
 * here they are plain function calls.
 */

/** A restaurant with its outlets. */
export async function getMerchantWithOutlets(id: string) {
  const merchant = await db.maybeOne('SELECT * FROM merchants WHERE id = $1', [id])
  if (!merchant) throw notFound('Merchant not found')
  return { ...toCamel(merchant), outlets: rowsToCamel(await db.query('SELECT * FROM outlets WHERE merchant_id = $1', [id])) } as { id: string; name: string; outlets: { id: string; name: string }[] } & Record<string, unknown>
}

/** Owners and managers with an email (renewal reminders, daily reports). */
export const listOwnerContacts = async (merchantId: string): Promise<{ id: string; name: string; email: string }[]> =>
  rowsToCamel(await db.query("SELECT id, name, email FROM users WHERE merchant_id = $1 AND role IN ('owner','manager') AND is_active AND email IS NOT NULL", [merchantId]))

export type AuditEntry = { merchantId?: string | null; actorName?: string; action: string; target?: string; meta?: unknown }

/** Adds an audit log row on behalf of another module. Never throws. */
export async function recordAudit(entry: AuditEntry) {
  await audit(null, entry.action, { merchantId: entry.merchantId ?? null, actorName: entry.actorName, target: entry.target, meta: entry.meta })
}
