/**
 * Backups (/api/backup): a daily backup of the whole platform and of each restaurant, kept on this server
 * and copied to Google Drive, with restore for the super admin (everything) and owners (their restaurant).
 *
 * Not a module: it works at the database level across every module's schema, like pg_dump.
 */
export { backupRoutes } from './backup.routes'
export { startBackupScheduler } from './backup.scheduler'
