import type { FastifyRequest } from 'fastify'
import type { ZodType } from 'zod'
import { badRequest } from './errors'

/** Parses input with a zod schema; the error handler turns a failure into a 400 with the first problem. */
export function parse<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data ?? {})
  if (!result.success) throw result.error
  return result.data
}

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw badRequest(message)
}

/** The ":id" route parameter. */
export const paramId = (req: FastifyRequest, name = 'id') => (req.params as Record<string, string>)[name]
