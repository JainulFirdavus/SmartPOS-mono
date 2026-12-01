/** Today's date (YYYY-MM-DD) in a time zone, used for daily order and invoice counters. */
export function localDate(tz = 'Asia/Kuala_Lumpur', d = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
  } catch {
    return d.toISOString().slice(0, 10)
  }
}
