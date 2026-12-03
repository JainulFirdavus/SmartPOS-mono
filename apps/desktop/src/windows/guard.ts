import { shell, type WebContents } from 'electron'
import { serverOrigin } from '../config'
import { state } from '../state'

/** True when a URL belongs to the configured Smart POS server. */
export const isServerUrl = (url: string) => {
  const origin = serverOrigin(state.config)
  try {
    return !!origin && new URL(url).origin === origin
  } catch {
    return false
  }
}

/**
 * Keeps a window on the Smart POS server: other sites never open inside the app.
 * Outside kiosk lock they open in the normal browser; with the lock on they are blocked.
 */
export function guardNavigation(contents: WebContents, opts: { allowFiles?: boolean } = {}) {
  const allowed = (url: string) => isServerUrl(url) || (!!opts.allowFiles && url.startsWith('file://'))
  contents.on('will-navigate', (event, url) => {
    if (allowed(url)) return
    event.preventDefault()
    if (!state.config.kioskLock && /^https?:\/\//.test(url)) void shell.openExternal(url)
  })
  contents.setWindowOpenHandler(({ url }) => {
    if (isServerUrl(url)) return { action: 'allow' }
    if (!state.config.kioskLock && /^https?:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  // No camera, microphone, location or notifications prompts on a shop device.
  contents.session.setPermissionRequestHandler((_wc, permission, callback) => callback(permission === 'clipboard-sanitized-write'))
}
