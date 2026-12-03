import { buildApp } from './app'
import { env } from './config/env'
import { closeAllDbs } from './core'
import { prepareDatabase } from './database'
import { startBillingJobs } from './modules/billing'
import { startPrintJobs } from './modules/print'
import { startRealtime } from './modules/realtime'
import { startBackupScheduler } from './platform/backup'

/** Starts the whole server: database, API, live updates and background jobs, all in one process. */
async function main() {
  await prepareDatabase()
  const app = await buildApp()
  const realtime = startRealtime(app.server)
  await app.listen({ port: env.apiPort, host: env.apiHost })
  const stopJobs = [startBillingJobs(), startPrintJobs(), startBackupScheduler()]
  console.log(`✓ Smart POS server on http://${env.apiHost}:${env.apiPort}  (API /api/*, live updates /socket.io, docs /api/docs)`)

  let stopping = false
  const shutdown = async (signal: string) => {
    if (stopping) return
    stopping = true
    console.log(`\n${signal}: shutting down…`)
    stopJobs.forEach((stop) => stop())
    await realtime.stop().catch(() => {})
    await app.close().catch(() => {})
    await closeAllDbs()
    process.exit(0)
  }
  process.once('SIGINT', () => void shutdown('SIGINT'))
  process.once('SIGTERM', () => void shutdown('SIGTERM'))
}

main().catch((err) => {
  console.error('Server failed to start:', err)
  process.exit(1)
})
