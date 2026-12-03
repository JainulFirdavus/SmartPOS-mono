const ESC = 0x1b
const GS = 0x1d

/** A short ESC/POS test page (used by the settings screen before the web app is involved). */
export function testPageBytes(label: string) {
  const text = (s: string) => Array.from(Buffer.from(s.replace(/[^\x20-\x7e\n]/g, '?'), 'ascii'))
  return new Uint8Array([
    ESC, 0x40, // initialise
    ESC, 0x61, 1, // centre
    ESC, 0x45, 1, ...text('SMART POS\n'), ESC, 0x45, 0,
    ...text(`Test page - ${label}\n`),
    ...text(`${new Date().toLocaleString()}\n\n`),
    ...text('If you can read this, the printer works.\n\n\n\n'),
    GS, 0x56, 0x42, 0, // feed and cut
  ])
}

/** Cash drawer pulse on the printer's DK port (pin 2). */
export const drawerKickBytes = () => new Uint8Array([ESC, 0x70, 0, 0x19, 0xfa])
