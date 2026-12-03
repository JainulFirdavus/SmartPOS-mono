import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import { config } from 'dotenv'
import type { NextConfig } from 'next'

const rootDir = fs.existsSync(path.resolve(process.cwd(), '.env'))
  ? process.cwd()
  : path.resolve(process.cwd(), '../..')
config({ path: path.join(rootDir, '.env'), quiet: true })

// The browser always calls /api/* on this site; Next forwards it to the API server.
// Websockets (/socket.io) go straight to the API server port (see src/lib/socket.ts).
const api = (process.env.API_URL || `http://127.0.0.1:${process.env.API_PORT || 8080}`).replace(/\/$/, '')

const nextConfig: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ['@rp/shared'],
  // Phones, tablets and kiosks open the dev server by this computer's LAN IP; allow those origins.
  allowedDevOrigins: ['127.0.0.1', '*.local', ...Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4').map((i) => i!.address)],
  env: { NEXT_PUBLIC_API_PORT: process.env.API_PORT || '8080' },
  // Old short guest links (already printed on table QR stickers and flyers) keep working forever.
  async redirects() {
    return [
      { source: '/m/:slug', destination: '/menu/:slug', permanent: true },
      { source: '/m/:slug/t/:token', destination: '/menu/:slug/table/:token', permanent: true },
      { source: '/o/:token', destination: '/order/:token', permanent: true },
      { source: '/q/:token', destination: '/table/:token', permanent: true },
      // The restaurant admin moved to /portal (Restaurant portal); old bookmarks and desktop apps keep working.
      { source: '/admin', destination: '/portal', permanent: true },
      { source: '/admin/:path*', destination: '/portal/:path*', permanent: true },
    ]
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${api}/api/:path*` }]
  },
}

export default nextConfig
