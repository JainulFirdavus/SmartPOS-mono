import crypto from 'node:crypto'

/** URL-safe random token (QR table tokens, order tracking tokens). */
export const randomToken = (bytes = 12) => crypto.randomBytes(bytes).toString('base64url')

/** Numeric code of `digits` length (device pairing codes). */
export const randomDigits = (digits = 6) => String(crypto.randomInt(0, 10 ** digits)).padStart(digits, '0')
