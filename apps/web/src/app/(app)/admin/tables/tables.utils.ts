'use client'


export function downloadQr(name: string) {
  const svg = document.querySelector('#qr-download svg')
  if (!svg) return
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `table-${name}-qr.svg` })
  a.click()
}
