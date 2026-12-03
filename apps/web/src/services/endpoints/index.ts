/**
 * Every API URL the web app calls, grouped by server module (/api/<module>/...).
 * Change a URL here and every page that uses it follows.
 */
export * from './identity'
export * from './billing'
export * from './catalog'
export * from './orders'
export * from './print'
export * from './backup'

/** Server health (super admin → System health). */
export const healthEndpoint = '/health'
