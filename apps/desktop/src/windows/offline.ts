import path from 'node:path'
import type { BrowserWindow } from 'electron'

const OFFLINE_PAGE = path.join(__dirname, '..', '..', 'static', 'offline.html')

/** ERR_ABORTED: a navigation replaced by another one, not a real failure. */
const ABORTED = -3

/**
 * When the server cannot be reached, shows a "reconnecting" page that retries by itself
 * and goes back to the screen as soon as the server answers.
 */
export function showOfflineOnFailure(win: BrowserWindow, targetUrl: () => string) {
  win.webContents.on('did-fail-load', (_event, code, description, url, isMainFrame) => {
    if (!isMainFrame || code === ABORTED || url.startsWith('file://')) return
    void win.loadFile(OFFLINE_PAGE, { query: { url: targetUrl(), error: description } }).catch(() => {})
  })
}
