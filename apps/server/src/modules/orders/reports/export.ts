import { round2 } from '@rp/shared'
import { badRequest } from '../../../core'
import { db } from '../orders.db'
import ExcelJS from 'exceljs'

type Column = { header: string; key: string; width: number; type?: 'money' | 'number' }

export async function exportReport(mid: string, type: string, from: Date, to: Date, tz: string, currency: string, outletId?: string | null) {
  const branch = outletId ?? null
  const dt = new Intl.DateTimeFormat('en-GB', { timeZone: tz, dateStyle: 'short', timeStyle: 'short' })
  let title = ''
  let columns: Column[] = []
  let rows: Record<string, unknown>[] = []
  if (type === 'invoices') {
    title = 'Invoice register'
    columns = [
      { header: 'Invoice #', key: 'number', width: 20 }, { header: 'Date', key: 'date', width: 17 }, { header: 'Type', key: 'type', width: 10 }, { header: 'Table', key: 'table', width: 10 },
      { header: 'Cashier', key: 'cashier', width: 14 }, { header: 'Subtotal', key: 'subtotal', width: 12, type: 'money' }, { header: 'Discount', key: 'discount', width: 11, type: 'money' },
      { header: 'Service', key: 'service', width: 11, type: 'money' }, { header: 'Tax', key: 'tax', width: 10, type: 'money' }, { header: 'Rounding', key: 'rounding', width: 10, type: 'money' },
      { header: 'Total', key: 'total', width: 12, type: 'money' }, { header: 'Payment', key: 'payment', width: 10 }, { header: 'Status', key: 'status', width: 8 },
    ]
    const list = await db.query('SELECT * FROM invoices WHERE merchant_id = $1 AND created_at BETWEEN $2 AND $3 AND ($4::uuid IS NULL OR outlet_id = $4) ORDER BY created_at', [mid, from, to, branch])
    rows = list.map((i) => ({ number: i.number, date: dt.format(i.created_at), type: i.order_type, table: i.table_name ?? '', cashier: i.cashier_name ?? '', subtotal: i.subtotal, discount: i.discount, service: i.service_charge, tax: i.tax, rounding: i.rounding, total: i.total, payment: i.payment_method, status: i.status }))
  } else if (type === 'items') {
    title = 'Item sales'
    columns = [{ header: 'Item', key: 'name', width: 32 }, { header: 'Qty', key: 'qty', width: 8, type: 'number' }, { header: 'Revenue', key: 'revenue', width: 13, type: 'money' }, { header: 'Cost', key: 'cost', width: 12, type: 'money' }, { header: 'Profit', key: 'profit', width: 12, type: 'money' }]
    const list = await db.query(`SELECT li->>'name' AS name, sum((li->>'qty')::int)::int AS qty, sum((li->>'total')::numeric) AS revenue, sum(COALESCE((li->>'cost')::numeric,0)) AS cost FROM invoices, jsonb_array_elements(items) li WHERE merchant_id = $1 AND created_at BETWEEN $2 AND $3 AND ($4::uuid IS NULL OR outlet_id = $4) AND status = 'paid' GROUP BY 1 ORDER BY revenue DESC`, [mid, from, to, branch])
    rows = list.map((r) => ({ ...r, profit: round2(r.revenue - r.cost) }))
  } else if (type === 'daily') {
    title = 'Daily sales'
    columns = [{ header: 'Date', key: 'day', width: 14 }, { header: 'Invoices', key: 'invoices', width: 10, type: 'number' }, { header: 'Gross', key: 'gross', width: 13, type: 'money' }, { header: 'Discount', key: 'discount', width: 12, type: 'money' }, { header: 'Tax', key: 'tax', width: 11, type: 'money' }, { header: 'Net sales', key: 'revenue', width: 13, type: 'money' }, { header: 'Cash', key: 'cash', width: 12, type: 'money' }, { header: 'Card', key: 'card', width: 12, type: 'money' }, { header: 'QR', key: 'qr', width: 12, type: 'money' }]
    rows = await db.query(
      `SELECT to_char(created_at AT TIME ZONE $4, 'YYYY-MM-DD') AS day, count(*)::int AS invoices, sum(subtotal) AS gross, sum(discount) AS discount, sum(tax) AS tax, sum(total) AS revenue,
        sum(total) FILTER (WHERE payment_method = 'cash') AS cash, sum(total) FILTER (WHERE payment_method = 'card') AS card, sum(total) FILTER (WHERE payment_method = 'qr') AS qr
       FROM invoices WHERE merchant_id = $1 AND created_at BETWEEN $2 AND $3 AND ($5::uuid IS NULL OR outlet_id = $5) AND status = 'paid' GROUP BY 1 ORDER BY 1`,
      [mid, from, to, tz, branch],
    )
  } else throw badRequest('Unknown report')

  const wb = new ExcelJS.Workbook()
  wb.creator = 'Restaurant POS'
  const ws = wb.addWorksheet(title)
  ws.addRow([title]).font = { bold: true, size: 14 }
  ws.addRow([`${new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(from)} to ${new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(to)} · ${currency}`])
  ws.addRow([])
  const header = ws.addRow(columns.map((c) => c.header))
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  header.eachCell((cell) => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF97316' } } })
  for (const r of rows) ws.addRow(columns.map((c) => (c.type ? Number(r[c.key] ?? 0) : r[c.key] ?? '')))
  columns.forEach((c, i) => {
    const col = ws.getColumn(i + 1)
    col.width = c.width
    if (c.type === 'money') col.numFmt = '#,##0.00'
  })
  const csv = [columns.map((c) => c.header).join(','), ...rows.map((r) => columns.map((c) => `"${String(r[c.key] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n')
  return { title, workbook: wb, csv }
}
