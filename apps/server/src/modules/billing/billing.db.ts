import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDb } from '../../core'

/** Tables: plans, addons, subscriptions, subscription_addons, payments, change_requests, leads (schema "billing"). */
export const db = createDb('billing')
export const MIGRATIONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'migrations')
