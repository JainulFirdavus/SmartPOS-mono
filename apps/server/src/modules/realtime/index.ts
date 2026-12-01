import type { Server as HttpServer } from 'node:http'
import { Server, type Socket } from 'socket.io'
import { pruneOutbox, subscribe, verifyToken, type Claims } from '../../core'
import { handleDisplayRelay } from './display-relay'
import { handleWatch } from './guest-watch'
import { joinOwnRooms } from './rooms'

/**
 * Live updates over socket.io on the same port as the API (path /socket.io).
 * Every event on the bus is emitted once to the rooms the publishing module listed.
 * Returns a stop function for graceful shutdown.
 */
export function startRealtime(server: HttpServer) {
  const io = new Server(server, { cors: { origin: true, credentials: true }, pingInterval: 20000, pingTimeout: 20000 })

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token
    ;(socket.data as { claims: Claims | null }).claims = typeof token === 'string' && token ? verifyToken(token) : null
    next()
  })

  io.on('connection', (socket: Socket) => {
    const claims = (socket.data as { claims: Claims | null }).claims
    joinOwnRooms(socket, claims)
    handleWatch(socket, claims)
    handleDisplayRelay(socket, claims)
  })

  // One emit to all rooms: a socket in several of them (merchant + outlet) still receives the event once.
  const unsubscribe = subscribe((event) => {
    if (event.rooms.length) io.to(event.rooms).emit('event', { type: event.type, data: event.data, at: event.createdAt })
  })

  const prune = setInterval(() => void pruneOutbox().catch(() => {}), 60 * 60_000)

  return {
    clients: () => io.engine.clientsCount,
    stop: async () => {
      clearInterval(prune)
      unsubscribe()
      await io.close()
    },
  }
}
