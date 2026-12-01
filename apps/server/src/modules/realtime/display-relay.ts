import type { Socket } from 'socket.io'
import type { Claims } from '../../core'

const RELAYED = ['cart:update', 'sale:complete', 'display:message', 'display:request'] as const

/** POS terminal ↔ customer display pairing ("display:<merchant>:<code>"). Only members of the restaurant may join or send. */
export function handleDisplayRelay(socket: Socket, claims: Claims | null) {
  const room = (code: string) => `display:${claims!.mid}:${code.slice(0, 20)}`

  socket.on('display:join', (data: { code?: string }) => {
    if (!claims?.mid || typeof data?.code !== 'string') return
    socket.join(room(data.code))
  })

  for (const event of RELAYED) {
    socket.on(event, (data: { code?: string; payload?: unknown }) => {
      if (!claims?.mid || typeof data?.code !== 'string') return
      socket.to(room(data.code)).emit(event, data.payload ?? null)
    })
  }
}
