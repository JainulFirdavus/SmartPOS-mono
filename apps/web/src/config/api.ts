/** Where the browser and the server components reach the API. */

/** Browser calls go to /api/* on the web app's own origin; Next forwards them to the API server (next.config.ts). */
export const API_PREFIX = '/api'

/** Server components call the API server directly. */
export const serverApiUrl = () => (process.env.API_URL || `http://127.0.0.1:${process.env.API_PORT || 8080}`).replace(/\/$/, '')

/** Socket.io connects straight to the API server port (Next's dev server does not proxy websockets). */
export function socketUrl() {
  if (process.env.NEXT_PUBLIC_SOCKET_URL) return process.env.NEXT_PUBLIC_SOCKET_URL
  const port = process.env.NEXT_PUBLIC_API_PORT || '8080'
  return `${window.location.protocol}//${window.location.hostname}:${port}`
}
