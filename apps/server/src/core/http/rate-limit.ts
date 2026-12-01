import rateLimit from '@fastify/rate-limit'
import type { FastifyInstance } from 'fastify'

/** Sign-in, sign-up, device pairing and guest order placement: at most this many tries per IP per minute. */
const STRICT_PER_MINUTE = 20
const SENSITIVE = /^\/api\/identity\/auth\/(login|signup|pin)|^\/api\/identity\/devices\/pair|^\/api\/orders\/public\/.+\/orders$/

/** 600 requests a minute per IP overall, plus the tighter limit on sensitive POSTs. */
export async function registerRateLimits(app: FastifyInstance) {
  await app.register(rateLimit, { global: true, max: 600, timeWindow: '1 minute', keyGenerator: (req) => req.ip })

  const buckets = new Map<string, number>()
  app.addHook('onRequest', async (req, reply) => {
    const url = req.url.split('?')[0]
    if (req.method !== 'POST' || !SENSITIVE.test(url)) return
    const minute = Math.floor(Date.now() / 60000)
    const bucket = `${req.ip}:${url}:${minute}`
    const count = (buckets.get(bucket) ?? 0) + 1
    buckets.set(bucket, count)
    if (buckets.size > 5000) for (const k of buckets.keys()) if (!k.endsWith(`:${minute}`)) buckets.delete(k)
    if (count > STRICT_PER_MINUTE) return reply.code(429).send({ error: 'Too many attempts. Please wait a minute and try again.' })
  })
}
