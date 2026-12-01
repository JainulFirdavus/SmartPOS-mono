import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDb } from '../../core'

/** Tables: merchants, outlets, users, devices, pairing_codes, audit_logs (schema "identity"). */
export const db = createDb('identity')
export const MIGRATIONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'migrations')
