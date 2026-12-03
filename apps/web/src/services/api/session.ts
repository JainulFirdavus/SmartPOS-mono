'use client'

/**
 * Browser API client. Every call goes to /api/<service>/... on this site (Next forwards it to the API server).
 *
 * Sessions kept in this browser:
 *   user   - owner / manager / super admin signed in with email + password (restaurant and super admin portals)
 *   device - a paired POS, kiosk, KDS or display screen (long-lived)
 *   staff  - a staff member signed in with a PIN on a paired device (short-lived)
 *   support- a super admin's "log in as" token for a restaurant (kept apart from their own session)
 */
export type SessionKind = 'user' | 'device' | 'staff' | 'support'
const KEY = (k: SessionKind) => `rp.session.${k}`

export function getToken(kind: SessionKind): string | null {
  try {
    const t = localStorage.getItem(KEY(kind))
    if (!t) return null
    const payload = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      localStorage.removeItem(KEY(kind))
      return null
    }
    return t
  } catch {
    return null
  }
}

export function setToken(kind: SessionKind, token: string | null) {
  try {
    if (token) localStorage.setItem(KEY(kind), token)
    else localStorage.removeItem(KEY(kind))
  } catch { /* storage blocked */ }
  window.dispatchEvent(new Event('rp:session'))
}

export function claimsOf(token: string | null): Record<string, any> | null {
  if (!token) return null
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
  } catch {
    return null
  }
}
