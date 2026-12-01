import type { Socket } from 'socket.io'
import { rooms, type Claims } from '../../core'

/**
 * Which rooms a socket joins from its token:
 *   staff / owners      -> m:<merchant>  (+ o:<outlet> when bound to one)
 *   paired devices      -> m:<merchant>, o:<outlet>
 *   super admins        -> super
 *   guests (no token)   -> nothing yet; they "watch" an order or a menu (see guest-watch.ts)
 */
export function joinOwnRooms(socket: Socket, claims: Claims | null) {
  if (claims?.typ === 'user' && claims.role === 'super_admin' && !claims.mid) socket.join(rooms.superAdmin())
  if (claims?.mid) socket.join(rooms.merchant(claims.mid))
  if (claims?.typ === 'device') socket.join(rooms.outlet(claims.oid))
  if (claims?.typ === 'user' && claims.oid) socket.join(rooms.outlet(claims.oid))
}
