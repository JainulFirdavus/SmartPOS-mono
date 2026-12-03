import { readSettings, updateSettings } from './backup.settings'
import { currentJob, runDaily } from './backup.service'

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const nowHHMM = () => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date())

/**
 * The daily backup, once a day at the chosen time (server local time). If the server was off at that time,
 * it runs as soon as it is back. Returns a stop function.
 */
export function startBackupScheduler() {
  const tick = async () => {
    const s = readSettings()
    if (!s.enabled || currentJob() || s.lastDailyDate === today() || nowHHMM() < s.time) return
    updateSettings((x) => { x.lastDailyDate = today() })
    const result = await runDaily().catch((err) => ({ ok: false, message: (err as Error).message }))
    if (!result.ok) console.error('[backup] daily backup:', result.message)
  }
  const timer = setInterval(() => void tick(), 60_000)
  return () => clearInterval(timer)
}
