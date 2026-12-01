/** The modules that make up the server. Each owns one Postgres schema and the /api/<name> URL prefix. */
export const MODULE_NAMES = ['identity', 'billing', 'catalog', 'orders', 'print'] as const
export type ModuleName = (typeof MODULE_NAMES)[number]

/** Postgres schemas: one per module plus "bus" for the event outbox. */
export const SCHEMAS = [...MODULE_NAMES, 'bus'] as const
export type SchemaName = (typeof SCHEMAS)[number]
