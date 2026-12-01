import { env } from '../../../core'
import bcrypt from 'bcryptjs'
import crypto from 'node:crypto'

export const hashSecret = (s: string) => bcrypt.hash(s, 10)
export const checkSecret = (s: string, hash: string | null) => (hash ? bcrypt.compare(s, hash) : Promise.resolve(false))
export const pinLookup = (merchantId: string, pin: string) => crypto.createHmac('sha256', env.jwtSecret).update(`${merchantId}:${pin}`).digest('hex')
