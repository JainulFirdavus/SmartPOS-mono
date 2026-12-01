import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDb } from '../../core'

/** Tables: print_jobs, mail_configs, email_log (schema "print"). */
export const db = createDb('print', { max: 3 })
export const MIGRATIONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'migrations')
