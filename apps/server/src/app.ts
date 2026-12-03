import cors from '@fastify/cors'
import Fastify from 'fastify'
import { env } from './config/env'
import { decodeAuth } from './core/auth'
import { docsRoutes } from './core/http/docs.routes'
import { registerErrorHandler } from './core/http/error-handler'
import { healthRoutes } from './core/http/health.routes'
import { registerRateLimits } from './core/http/rate-limit'
import { MODULES } from './modules/registry'
import { backupRoutes } from './platform/backup'

/**
 * The whole API as one Fastify app. Every module is mounted at /api/<module>, so the URLs are the same as in the
 * microservice version and the web app, devices, Swagger docs and tests did not change.
 */
export async function buildApp() {
  const app = Fastify({
    logger: { level: env.logLevel },
    bodyLimit: 12 * 1024 * 1024,
    trustProxy: true,
  })

  await app.register(cors, { origin: true, credentials: true })
  await registerRateLimits(app)
  app.decorateRequest('auth', null)
  app.addHook('onRequest', decodeAuth)
  registerErrorHandler(app)

  for (const m of MODULES) {
    await app.register(async (scope) => {
      // Each module has its own request size limit (menus with images are bigger than a sign-in).
      scope.addHook('onRoute', (route) => {
        route.bodyLimit ??= m.bodyLimit
      })
      await m.routes(scope)
    }, { prefix: `/api/${m.name}` })
  }

  // Backups work across every module's schema, so they are mounted next to the modules rather than as one.
  await app.register(backupRoutes, { prefix: '/api/backup' })
  await docsRoutes(app)
  await healthRoutes(app, Object.fromEntries(MODULES.map((m) => [m.name, m.db])))
  return app
}
