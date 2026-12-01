import type { Socket } from 'socket.io'
import { rooms, type Claims } from '../../core'

/** Guests follow an order or a menu. Tokens are unguessable, so knowing one is enough. Admins may watch one outlet. */
export function handleWatch(socket: Socket, claims: Claims | null) {
  socket.on('watch', (data: { track?: string; menu?: string; outlet?: string }) => {
    if (typeof data?.track === 'string' && /^[\w-]{8,40}$/.test(data.track)) socket.join(rooms.track(data.track))
    if (typeof data?.menu === 'string' && /^[a-z0-9-]{1,80}$/.test(data.menu)) socket.join(rooms.menu(data.menu))
    if (typeof data?.outlet === 'string' && claims?.mid && claims.typ === 'user') socket.join(rooms.outlet(data.outlet))
  })
}
