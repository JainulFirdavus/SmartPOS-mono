import type { FastifyInstance } from 'fastify'
import { MODULE_NAMES } from '../../config/modules'
import type { Db } from '../db/client'

/**
 * /api/health checks the database once per module schema; /api/<module>/health answers for one module
 * (kept so monitors set up for the microservice version keep working).
 */
export async function healthRoutes(app: FastifyInstance, dbs: Record<string, Db>) {
  const ping = async (name: string) => {
    const started = Date.now()
    try {
      await dbs[name]?.query('SELECT 1')
      return { service: name, ok: true, ms: Date.now() - started }
    } catch {
      return { service: name, ok: false, ms: Date.now() - started }
    }
  }

  app.get('/api/health', async () => {
    const services = await Promise.all(MODULE_NAMES.map(ping))
    return { ok: services.every((s) => s.ok), mode: 'monolith', services, time: new Date().toISOString() }
  })

  for (const name of MODULE_NAMES) {
    app.get(`/api/${name}/health`, async () => ({ ...(await ping(name)), time: new Date().toISOString() }))
  }
}
