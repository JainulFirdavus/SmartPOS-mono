import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDb, env } from '../../core'

/** Tables: restaurants, categories, items, modifier_groups, modifiers, item_modifier_groups, promotions, uploads (schema "catalog"). */
export const db = createDb('catalog')
export const MIGRATIONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'migrations')

/** Uploaded menu images live on disk under DATA_DIR/uploads/<merchant id>/. */
export const UPLOAD_DIR = path.join(env.dataDir, 'uploads')
fs.mkdirSync(UPLOAD_DIR, { recursive: true })
