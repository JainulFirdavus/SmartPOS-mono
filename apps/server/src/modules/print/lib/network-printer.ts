import { HttpError } from '../../../core'
import net from 'node:net'

export const HOST_RE = /^[A-Za-z0-9]([A-Za-z0-9.-]{0,253}[A-Za-z0-9])?$|^\[?[0-9A-Fa-f:]+\]?$/

/** Raw ESC/POS over TCP port 9100 (ported from POS printer.js). Works when this service runs on the restaurant's LAN. */
export function sendNetwork(host: string, port: number, buf: Uint8Array) {
  if (!HOST_RE.test(host)) return Promise.reject(new HttpError(400, 'Set the printer IP address first (e.g. 192.168.1.100)'))
  return new Promise<void>((resolve, reject) => {
    const sock = net.createConnection({ host, port })
    const fail = (msg: string) => {
      sock.destroy()
      reject(new HttpError(502, msg))
    }
    sock.setTimeout(4000, () => fail(`Printer at ${host}:${port} did not respond. Check it is on and the IP address is right.`))
    sock.once('error', (e: NodeJS.ErrnoException) => fail(`Cannot reach printer at ${host}:${port} (${e.code || e.message})`))
    sock.once('connect', () =>
      sock.end(Buffer.from(buf), () => {
        resolve()
        setTimeout(() => sock.destroy(), 1500).unref()
      }),
    )
  })
}
