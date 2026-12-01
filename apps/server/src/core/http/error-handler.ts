import type { FastifyInstance } from 'fastify'
import { ZodError } from 'zod'
import { HttpError } from './errors'

/** Every error becomes JSON { error, code, details }. Unknown errors are logged and hidden from the caller. */
export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((err: unknown, req, reply) => {
    if (err instanceof ZodError) {
      const first = err.issues[0]
      const field = first?.path.join('.')
      return reply.status(400).send({ error: field ? `${field}: ${first.message}` : first?.message ?? 'Invalid request', code: 'validation', details: err.issues })
    }
    if (err instanceof HttpError) return reply.status(err.status).send({ error: err.message, code: err.code, details: err.details })
    const e = err as { statusCode?: number; message?: string; code?: string }
    if (e.code === '23505') return reply.status(409).send({ error: 'That already exists', code: 'conflict' }) // unique violation
    if (e.code === '22P02') return reply.status(400).send({ error: 'Invalid id', code: 'bad_request' }) // bad uuid
    if (e.statusCode && e.statusCode < 500) return reply.status(e.statusCode).send({ error: e.message, code: e.code })
    req.log.error(err)
    console.error(`[${req.method} ${req.url.split('?')[0]}]`, err)
    return reply.status(500).send({ error: 'Something went wrong on our side. Please try again.', code: 'internal' })
  })
  app.setNotFoundHandler((_req, reply) => reply.status(404).send({ error: 'Not found', code: 'not_found' }))
}
