'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Download, ExternalLink, Pencil, Plus, Printer, QrCode, RefreshCw, Trash2 } from 'lucide-react'
import { Badge, Button, Card, EmptyState, IconButton, Modal, PageHeader, Segmented, Spinner, UpgradeNotice, useUI } from '@/components/ui'
import { api } from '@/services/api'
import { useData } from '@/hooks'
import { money } from '@/lib/format'
import { useAdmin, useAdminEvents } from '../session'
import { ordersEndpoints } from '@/services/endpoints'
import type { Table } from './tables.types'
import { downloadQr } from './tables.utils'
import { TableModal } from './components/table-modal'
import { BulkModal } from './components/bulk-modal'
import { FloorPlanEditor } from './components/floor-plan-editor'
import { RfidCards } from './components/rfid-cards'

type View = 'tables' | 'plan' | 'cards'

export default function TablesPage() {
  const { token, has, me, currency } = useAdmin()
  const { toast, confirm } = useUI()
  const { data, loading, reload } = useData<Table[]>(ordersEndpoints.tables, token)
  useAdminEvents(['tables.changed', 'bill.changed', 'order.*'], useCallback(() => void reload(), [reload]))
  const [edit, setEdit] = useState<Partial<Table> | null>(null)
  const [bulk, setBulk] = useState(false)
  const [preview, setPreview] = useState<Table | null>(null)
  const [view, setView] = useState<View>('tables')
  // ?view=plan or ?view=cards opens that part directly.
  useEffect(() => { const v = new URLSearchParams(window.location.search).get('view'); if (v === 'plan' || v === 'cards') setView(v) }, [])
  const [origin, setOrigin] = useState('')
  useEffect(() => setOrigin(window.location.origin), [])
  const qrUrl = (t: Table) => `${origin}/table/${t.qrToken}`
  const areas = useMemo(() => [...new Set((data ?? []).map((t) => t.area))], [data])
  const isLocal = /localhost|127\.0\.0\.1/.test(origin)

  if (!has('tables')) return <UpgradeNotice feature="Table management" />
  return (
    <>
      <PageHeader title="Tables & QR codes" subtitle={has('qr_ordering') ? 'Each table has its own QR code. Guests scan it to see the menu and order straight to your POS.' : 'Each table has its own QR code showing your digital menu. Upgrade to Standard to let guests order from it.'}
        actions={<><Button variant="secondary" icon={<Printer className="size-4" />} onClick={() => window.print()} disabled={!data?.length}>Print all QR codes</Button><Button variant="secondary" onClick={() => setBulk(true)}>Add many</Button><Button icon={<Plus className="size-4" />} onClick={() => setEdit({ name: '', area: areas[0] ?? 'Main', seats: 4, isActive: true })}>Table</Button></>} />
      <div className="mb-5"><Segmented value={view} onChange={setView} options={[{ value: 'tables', label: 'Tables & QR' }, { value: 'plan', label: 'Floor plan' }, { value: 'cards', label: 'RFID cards' }]} /></div>
      {view === 'plan' && (loading && !data ? <Spinner /> : <FloorPlanEditor tables={data ?? []} token={token!} onSaved={() => void reload()} />)}
      {view === 'cards' && <RfidCards token={token!} currency={currency} />}
      {view === 'tables' && <>
      {isLocal && <div className="mb-5 rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning"><b>Tip:</b> you opened the admin on <b>localhost</b>, so these QR codes only work on this computer. Open the admin with this computer’s Wi-Fi IP address (for example http://192.168.1.20:3100) and the QR codes will work on guests’ phones.</div>}
      {loading && !data ? <Spinner /> : data?.length ? areas.map((area) => (
        <section key={area} className="mb-8">
          <h2 className="mb-3 font-display text-lg font-bold">{area} <span className="text-sm font-medium text-muted">· {data.filter((t) => t.area === area).length} tables</span></h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
            {data.filter((t) => t.area === area).map((t) => (
              <Card key={t.id} className={`!p-4 ${t.isActive ? '' : 'opacity-50'}`}>
                <div className="flex items-start justify-between">
                  <div><div className="font-display text-2xl font-extrabold">{t.name}</div><div className="text-xs text-muted">{t.seats} seats</div></div>
                  {t.billId ? <Badge tone="warning" dot>Occupied</Badge> : <Badge tone="success" dot>Free</Badge>}
                </div>
                <button className="mx-auto my-3 block rounded-xl bg-white p-2" onClick={() => setPreview(t)} aria-label={`Show QR for ${t.name}`}>{origin && <QRCodeSVG value={qrUrl(t)} size={96} />}</button>
                <div className="flex min-h-5 items-center justify-between text-xs">
                  {t.billId ? <span className="font-bold">{money(t.billTotal, currency)} · {t.guests} pax</span> : <span className="text-muted">No open bill</span>}
                  {t.pendingOrders > 0 && <Badge tone="warning">{t.pendingOrders} new</Badge>}
                </div>
                <div className="mt-2 flex justify-end gap-0.5 border-t border-line pt-2">
                  <IconButton label="Open guest page" onClick={() => window.open(qrUrl(t), '_blank')}><ExternalLink className="size-4" /></IconButton>
                  <IconButton label="Edit" onClick={() => setEdit(t)}><Pencil className="size-4" /></IconButton>
                  <IconButton label="Delete" onClick={async () => { if (await confirm({ title: `Delete table ${t.name}?`, message: 'Its printed QR code stops working.', danger: true, confirmLabel: 'Delete' })) { try { await api(ordersEndpoints.table(t.id), { method: 'DELETE', token }); void reload() } catch (e) { toast((e as Error).message, 'error') } } }}><Trash2 className="size-4" /></IconButton>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )) : <Card><EmptyState icon={<QrCode className="size-6" />} title="No tables yet" action={<Button onClick={() => setBulk(true)}>Create tables T1–T10</Button>}>Create your tables, then print their QR codes and stick them on the tables.</EmptyState></Card>}

      </>}

      {/* Printable QR sheet (only visible when printing) */}
      <div className="print-sheet hidden print:block">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10mm', padding: '10mm' }}>
          {(data ?? []).filter((t) => t.isActive).map((t) => (
            <div key={t.id} style={{ border: '1px dashed #bbb', borderRadius: 12, padding: '6mm', textAlign: 'center', breakInside: 'avoid', fontFamily: 'sans-serif' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#f97316', letterSpacing: 2 }}>{me.merchant.name.toUpperCase()}</div>
              <div style={{ fontSize: 30, fontWeight: 800, margin: '2mm 0' }}>Table {t.name}</div>
              {origin && <QRCodeSVG value={qrUrl(t)} size={150} />}
              <div style={{ marginTop: '3mm', fontSize: 13, fontWeight: 700 }}>Scan to see the menu{has('qr_ordering') ? ' & order' : ''}</div>
              <div style={{ fontSize: 10, color: '#888' }}>No app needed · use your phone camera</div>
            </div>
          ))}
        </div>
      </div>

      {preview && <Modal open onClose={() => setPreview(null)} title={`Table ${preview.name}`} size="sm" footer={<>
        <Button variant="ghost" className="mr-auto" icon={<RefreshCw className="size-4" />} onClick={async () => { if (await confirm({ title: 'Make a new QR code?', message: 'The old printed QR code for this table will stop working.', confirmLabel: 'New QR code' })) { await api(ordersEndpoints.newTableQr(preview.id), { method: 'POST', token }); setPreview(null); void reload() } }}>New code</Button>
        <Button variant="secondary" icon={<Download className="size-4" />} onClick={() => downloadQr(preview.name)}>Download</Button>
      </>}>
        <div className="grid justify-items-center gap-3">
          <div id="qr-download" className="rounded-2xl bg-white p-4"><QRCodeSVG value={qrUrl(preview)} size={240} includeMargin /></div>
          <a href={qrUrl(preview)} target="_blank" rel="noreferrer" className="break-all text-center text-xs text-primary">{qrUrl(preview)}</a>
        </div>
      </Modal>}
      {edit && <TableModal table={edit} areas={areas} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); void reload() }} />}
      {bulk && <BulkModal onClose={() => setBulk(false)} onSaved={() => { setBulk(false); void reload() }} />}
    </>
  )
}
