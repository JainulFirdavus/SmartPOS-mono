import { formatMoney } from '@rp/shared'
import { localDate } from '../../../core'
import { getDailyReport } from '../../orders/orders.api'
import type { PrintSettings } from '../print.types'
import { deliverEmail } from './mailer'

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Daily report email (ported from POS dailyReport.js, simplified). */
export function renderDaily(summary: any, settings: PrintSettings, day: string) {
  const money = (v: number) => formatMoney(v, settings.currency)
  const t = summary.totals
  const kpi = (label: string, value: string) => `<td style="padding:12px;background:#fff7ed;border-radius:10px;width:25%"><div style="font-size:12px;color:#9a3412">${esc(label)}</div><div style="font-size:20px;font-weight:700;color:#1c1917">${esc(value)}</div></td>`
  const rows = (headers: string[], data: string[][]) => data.length
    ? `<table cellspacing="0" style="width:100%;border-collapse:collapse"><tr>${headers.map((h, i) => `<th style="text-align:${i ? 'right' : 'left'};padding:6px 8px;border-bottom:2px solid #fed7aa;font-size:12px;color:#78716c">${esc(h)}</th>`).join('')}</tr>${data.map((r) => `<tr>${r.map((c, i) => `<td style="padding:6px 8px;border-bottom:1px solid #f5f5f4;font-size:14px;text-align:${i ? 'right' : 'left'}">${c}</td>`).join('')}</tr>`).join('')}</table>`
    : '<p style="color:#a8a29e">Nothing recorded.</p>'
  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#1c1917">
    <h1 style="font-size:22px;margin:0 0 4px">${esc(settings.storeName)} — daily report</h1><p style="color:#78716c;margin:0 0 18px">${esc(day)}</p>
    <table cellspacing="8" style="width:100%"><tr>${kpi('Net sales', money(t.revenue))}${kpi('Invoices', String(t.invoices))}${kpi('Avg ticket', money(t.avgTicket))}${kpi('Discounts', money(t.discount))}</tr></table>
    <h2 style="font-size:16px;margin:24px 0 8px">Payments</h2>${rows(['Method', 'Count', 'Total'], summary.payments.map((p: any) => [esc(p.method), String(p.count), money(p.total)]))}
    <h2 style="font-size:16px;margin:24px 0 8px">Top items</h2>${rows(['Item', 'Qty', 'Revenue'], summary.items.slice(0, 15).map((i: any) => [esc(i.name), String(i.qty), money(i.revenue)]))}
    <p style="color:#a8a29e;font-size:12px;margin-top:28px">Voided: ${summary.voids.count} (${money(summary.voids.total)}) · Open bills now: ${summary.openBills}</p></div>`
  const text = `${settings.storeName} daily report ${day}\nNet sales: ${money(t.revenue)}\nInvoices: ${t.invoices}\nAverage ticket: ${money(t.avgTicket)}`
  return { html, text }
}

export async function sendDaily(mid: string, recipients: string[], day?: string) {
  const { settings, summary } = await getDailyReport(mid, day)
  const label = day ?? localDate(settings.timezone)
  const { html, text } = renderDaily(summary, settings, label)
  await deliverEmail(mid, recipients, `${settings.storeName} — sales report ${label}`, text, html)
}
