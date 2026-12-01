import jwt from 'jsonwebtoken'
import type { FastifyRequest } from 'fastify'
import { env } from '../../config/env'
import type { Claims } from './claims'

export function signToken(claims: Claims, expiresIn: jwt.SignOptions['expiresIn'] = '12h') {
  return jwt.sign(claims, env.jwtSecret, { expiresIn })
}

export function verifyToken(token: string): Claims | null {
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as Claims & { iat?: number; exp?: number }
    if (decoded.typ !== 'user' && decoded.typ !== 'device') return null
    return decoded
  } catch {
    return null
  }
}

export function tokenFromRequest(req: FastifyRequest) {
  const header = req.headers.authorization ?? ''
  return header.startsWith('Bearer ') ? header.slice(7) : null
}

/** onRequest hook: decodes the bearer token if present. Route guards decide what is required. */
export async function decodeAuth(req: FastifyRequest) {
  const token = tokenFromRequest(req)
  req.auth = token ? verifyToken(token) : null
}
