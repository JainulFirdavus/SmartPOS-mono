import type { FastifyInstance } from 'fastify'
import { startAutoPrint } from './jobs/auto-print.job'
import { startDailyScheduler } from './jobs/daily-report.job'
import { mailRoutes } from './routes/mail.routes'
import { printerRoutes } from './routes/printers.routes'

export { MIGRATIONS as printMigrations, db as printDb } from './print.db'

/** Print module (/api/print): network receipt and kitchen printers, print log, daily report emails. */
export default async function printModule(app: FastifyInstance) {
  await printerRoutes(app)
  await mailRoutes(app)
}

/** Background work: automatic printing and the daily report email. Returns a stop function. */
export function startPrintJobs() {
  const stops = [startAutoPrint(), startDailyScheduler()]
  return () => stops.forEach((stop) => stop())
}
