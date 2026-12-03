'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { type KioskLayout } from '@rp/shared/features'
import { Card, CardHeader, Segmented, Select } from '@/components/ui'
import { DEVICES, type Device, type Screen } from '../kiosk-settings.config'

/** The real kiosk page in a frame at a real screen size, scaled down to fit; unsaved changes are sent to it live. */
export function KioskPreview({ layout }: { layout: KioskLayout }) {
  const [device, setDevice] = useState<Device>('portrait')
  const [screen, setScreen] = useState<Screen>('menu')
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [width, setWidth] = useState(600)
  const d = DEVICES[device]
  const maxH = 760
  const zoom = Math.min(width / d.w, maxH / d.h)

  useEffect(() => {
    if (!box.current) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [])
  const send = useCallback((msg: object) => frame.current?.contentWindow?.postMessage(msg, window.location.origin), [])
  // Push the draft whenever it changes, and again whenever the kiosk (re)loads and says it is ready.
  const json = JSON.stringify(layout)
  useEffect(() => { send({ type: 'rp:kiosk-layout', layout }) }, [json, send]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow || e.data?.type !== 'rp:kiosk-ready') return
      send({ type: 'rp:kiosk-layout', layout })
      send({ type: 'rp:kiosk-show', screen })
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [json, screen, send]) // eslint-disable-line react-hooks/exhaustive-deps
  const show = (s: Screen) => { setScreen(s); send({ type: 'rp:kiosk-show', screen: s }) }

  return (
    <Card className="2xl:sticky 2xl:top-6 2xl:h-fit">
      <CardHeader title="Live preview" subtitle="The real kiosk with your menu. Orders placed here are not sent." />
      <div className="mb-3 flex flex-wrap gap-2">
        <Segmented size="sm" value={screen} onChange={show} options={[{ value: 'attract', label: 'Welcome' }, { value: 'menu', label: 'Menu' }, { value: 'dish', label: 'Dish popup' }, { value: 'review', label: 'Your order' }]} />
        <Select className="!h-9 w-auto text-sm" value={device} onChange={(e) => setDevice(e.target.value as Device)}>{Object.entries(DEVICES).map(([v, x]) => <option key={v} value={v}>{x.label}</option>)}</Select>
      </div>
      <div ref={box} className="w-full">
        <div className="mx-auto overflow-hidden rounded-2xl border-[6px] border-stone-900 bg-stone-900 shadow-xl" style={{ width: d.w * zoom + 12, height: d.h * zoom + 12 }}>
          <iframe key={device} ref={frame} src="/kiosk?preview" title="Kiosk preview" style={{ width: d.w, height: d.h, transform: `scale(${zoom})`, transformOrigin: '0 0' }} className="block border-0 bg-white" />
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-muted">{d.label} shown at {Math.round(zoom * 100)}%</p>
    </Card>
  )
}
