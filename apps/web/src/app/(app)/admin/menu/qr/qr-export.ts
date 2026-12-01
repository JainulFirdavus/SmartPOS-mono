'use client'


export const qrSvg = () => document.querySelector('#menu-qr svg') as SVGSVGElement | null

export function save(href: string, name: string) {
  Object.assign(document.createElement('a'), { href, download: name }).click()
}

export function downloadSvg(name: string) {
  const svg = qrSvg()
  if (!svg) return
  save(URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })), `${name}.svg`)
}

/** Renders the QR at 1024 px so it stays sharp when printed large. */
export async function downloadPng(name: string) {
  const svg = qrSvg()
  if (!svg) return
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`
  await img.decode()
  const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 })
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(img, 0, 0, 1024, 1024)
  save(canvas.toDataURL('image/png'), `${name}.png`)
}

export function printQr(title: string) {
  const svg = qrSvg()
  if (!svg) return
  const w = window.open('', '_blank', 'width=480,height=640')
  if (!w) return
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
  w.document.write(`<!doctype html><title>${esc(title)} menu QR</title><style>body{font-family:system-ui,sans-serif;text-align:center;padding:24px}svg{width:80mm;height:80mm}h1{margin:12px 0 4px;font-size:22px}p{margin:0;color:#555}</style>${new XMLSerializer().serializeToString(svg)}<h1>${esc(title)}</h1><p>Scan to see our menu</p><script>onload=()=>{print();setTimeout(close,300)}</script>`)
  w.document.close()
}
