import type { FastifyRequest } from 'fastify'
import { db } from '../identity.db'

/** Writes one audit log row. Never throws: a failed audit must not fail the action it records. */
export async function audit(req: FastifyRequest | null, action: string, opts: { merchantId?: string | null; target?: string; meta?: unknown; actorId?: string | null; actorName?: string } = {}) {
  const a = req?.auth
  await db
    .query('INSERT INTO audit_logs (merchant_id, actor_id, actor_name, action, target, meta, ip) VALUES ($1,$2,$3,$4,$5,$6,$7)', [
      opts.merchantId ?? a?.mid ?? null,
      opts.actorId ?? (a?.typ === 'user' ? (a.imp ?? a.sub) : null),
      opts.actorName ?? (a ? (a.typ === 'device' ? `${a.name} (device)` : a.name) : 'system'),
      action,
      opts.target ?? null,
      JSON.stringify(opts.meta ?? {}),
      req?.ip ?? null,
    ])
    .catch((err) => console.error('[identity] audit failed', err.message))
}

