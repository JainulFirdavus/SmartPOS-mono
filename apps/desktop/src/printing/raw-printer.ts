import { spawn } from 'node:child_process'
import net from 'node:net'
import type { PrinterTarget } from '../config'

const HOST = /^[A-Za-z0-9]([A-Za-z0-9.-]{0,253}[A-Za-z0-9])?$|^\[?[0-9A-Fa-f:]+\]?$/

/** ESC/POS bytes over TCP (port 9100 on most network receipt printers). */
function sendNetwork(host: string, port: number, bytes: Buffer) {
  if (!HOST.test(host)) return Promise.reject(new Error('Set the printer IP address first (e.g. 192.168.1.100)'))
  return new Promise<void>((resolve, reject) => {
    const sock = net.createConnection({ host, port })
    const fail = (msg: string) => {
      sock.destroy()
      reject(new Error(msg))
    }
    sock.setTimeout(4000, () => fail(`Printer at ${host}:${port} did not respond. Check it is on and the IP address is right.`))
    sock.once('error', (e: NodeJS.ErrnoException) => fail(`Cannot reach printer at ${host}:${port} (${e.code || e.message})`))
    sock.once('connect', () => sock.end(bytes, () => {
      resolve()
      setTimeout(() => sock.destroy(), 1500).unref()
    }))
  })
}

/** ESC/POS bytes to a printer installed in macOS / Linux (CUPS), unchanged by the driver. */
function sendCups(name: string, bytes: Buffer) {
  return new Promise<void>((resolve, reject) => {
    const lp = spawn('lp', ['-d', name, '-o', 'raw'], { stdio: ['pipe', 'ignore', 'pipe'] })
    let err = ''
    lp.stderr.on('data', (d) => (err += d))
    lp.once('error', (e) => reject(new Error(`Could not start printing: ${e.message}`)))
    lp.once('close', (code) => (code === 0 ? resolve() : reject(new Error(err.trim() || `Printing failed (code ${code})`))))
    lp.stdin.end(bytes)
  })
}

/** True when raw ESC/POS bytes can go to this target (Windows printers take pages, not raw bytes). */
export const takesRawBytes = (target: PrinterTarget) => target.kind === 'network' || (target.kind === 'system' && process.platform !== 'win32')

/** Sends raw ESC/POS bytes (receipt, kitchen ticket, cash drawer pulse) to a printer. */
export async function sendRaw(target: PrinterTarget, bytes: Uint8Array) {
  const buf = Buffer.from(bytes)
  if (target.kind === 'network') return sendNetwork(target.host, target.port || 9100, buf)
  if (target.kind === 'system') {
    if (process.platform === 'win32') throw new Error('On Windows, choose a network printer for kitchen tickets and the cash drawer, or set the drawer to open in the printer driver.')
    return sendCups(target.name, buf)
  }
  throw new Error('That printer is not set up on this device. Open Smart POS settings (Ctrl+Shift+, or ⌘⇧,).')
}
