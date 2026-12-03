import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDb } from '../../core'

/**
 * Tables: settings, tables, bills, orders, order_items, invoices, customers, feedback, counters, drawer_events, shifts, rfid_cards
 * (schema "orders").
 */
export const db = createDb('orders', { max: 10 })
export const MIGRATIONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'migrations')
