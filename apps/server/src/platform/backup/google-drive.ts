import fs from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import jwt from 'jsonwebtoken'
import { env } from '../../config/env'
import { readSettings, updateSettings } from './backup.settings'
import type { BackupKind, BackupMeta } from './backup.store'

/**
 * Google Drive copies of the backups, through the super admin's Google account (OAuth).
 * Scope "drive.file": the app only sees the files it created itself, never the rest of the Drive.
 */
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const API = 'https://www.googleapis.com/drive/v3'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3'
const SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/drive.file']
const FOLDER = 'Smart POS backups'

export const driveConfigured = () => !!(env.google.clientId && env.google.clientSecret)
export const driveConnected = () => driveConfigured() && !!readSettings().drive.refreshToken

/** The Google sign-in page. `state` carries where to come back to, signed so nobody can forge the callback. */
export function connectUrl(returnTo: string) {
  if (!driveConfigured()) throw new Error('Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env first')
  const state = jwt.sign({ typ: 'drive-connect', returnTo }, env.jwtSecret, { expiresIn: '15m' })
  const q = new URLSearchParams({
    client_id: env.google.clientId, redirect_uri: env.google.redirectUri, response_type: 'code', scope: SCOPES.join(' '),
    access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state,
  })
  return `${AUTH_URL}?${q}`
}

/** Google sends the super admin back here: swaps the code for a long-lived refresh token. Returns where to go next. */
export async function finishConnect(code: string, state: string) {
  let returnTo: string
  try {
    const s = jwt.verify(state, env.jwtSecret) as { typ?: string; returnTo?: string }
    if (s.typ !== 'drive-connect' || !s.returnTo) throw new Error()
    returnTo = s.returnTo
  } catch {
    throw new Error('The Google sign-in link expired. Start again from Backups.')
  }
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: env.google.clientId, client_secret: env.google.clientSecret, redirect_uri: env.google.redirectUri, grant_type: 'authorization_code' }),
  })
  const tokens = await res.json() as { refresh_token?: string; access_token?: string; id_token?: string; expires_in?: number; error_description?: string }
  if (!res.ok || !tokens.refresh_token) throw new Error(tokens.error_description || 'Google did not allow offline access. Try connecting again.')
  const email = tokens.id_token ? (jwt.decode(tokens.id_token) as { email?: string } | null)?.email ?? null : null
  updateSettings((s) => { s.drive = { refreshToken: tokens.refresh_token!, email, folderId: null } })
  cached = tokens.access_token ? { token: tokens.access_token, until: Date.now() + ((tokens.expires_in ?? 3600) - 60) * 1000 } : null
  return returnTo
}

export async function disconnect() {
  const token = readSettings().drive.refreshToken
  updateSettings((s) => { s.drive = { refreshToken: null, email: null, folderId: null } })
  cached = null
  if (token) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: 'POST' }).catch(() => {})
}

let cached: { token: string; until: number } | null = null

async function accessToken() {
  if (cached && cached.until > Date.now()) return cached.token
  const refresh = readSettings().drive.refreshToken
  if (!refresh || !driveConfigured()) throw new Error('Google Drive is not connected')
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ refresh_token: refresh, client_id: env.google.clientId, client_secret: env.google.clientSecret, grant_type: 'refresh_token' }),
  })
  const data = await res.json() as { access_token?: string; expires_in?: number; error?: string; error_description?: string }
  if (!res.ok || !data.access_token) {
    if (data.error === 'invalid_grant') throw new Error('Google Drive access was removed. Connect Google Drive again.')
    throw new Error(data.error_description || 'Could not sign in to Google Drive')
  }
  cached = { token: data.access_token, until: Date.now() + ((data.expires_in ?? 3600) - 60) * 1000 }
  return cached.token
}

async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, headers: { authorization: `Bearer ${await accessToken()}`, ...init.headers } })
  if (!res.ok) {
    const body = await res.json().catch(() => null) as { error?: { message?: string } } | null
    throw new Error(`Google Drive: ${body?.error?.message ?? res.statusText}`)
  }
  return (res.status === 204 ? null : await res.json()) as T
}

/** The "Smart POS backups" folder in the connected Drive (created the first time). */
async function folderId() {
  const saved = readSettings().drive.folderId
  if (saved) return saved
  const q = `mimeType='application/vnd.google-apps.folder' and name='${FOLDER}' and trashed=false`
  const found = await call<{ files: { id: string }[] }>(`${API}/files?${new URLSearchParams({ q, fields: 'files(id)', pageSize: '1' })}`)
  const id = found.files[0]?.id ?? (await call<{ id: string }>(`${API}/files?fields=id`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: FOLDER, mimeType: 'application/vnd.google-apps.folder' }),
  })).id
  updateSettings((s) => { s.drive.folderId = id })
  return id
}

/** Uploads a backup file (streamed, so big platform backups are fine). Returns the Drive file id. */
export async function uploadToDrive(file: string, meta: BackupMeta) {
  const parent = await folderId()
  const start = await fetch(`${UPLOAD}/files?uploadType=resumable&fields=id`, {
    method: 'POST',
    headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-length': String(meta.size) },
    body: JSON.stringify({
      name: meta.name, parents: [parent],
      description: meta.kind === 'platform' ? 'Smart POS platform backup' : `Smart POS backup of ${meta.restaurant ?? 'a restaurant'}`,
      appProperties: { kind: meta.kind, merchantId: meta.merchantId ?? '', trigger: meta.trigger, createdAt: meta.createdAt },
    }),
  })
  const session = start.headers.get('location')
  if (!start.ok || !session) throw new Error(`Google Drive: could not start the upload (${start.status})`)
  const put = await fetch(session, {
    method: 'PUT',
    headers: { 'content-length': String(meta.size), 'content-type': 'application/gzip' },
    body: Readable.toWeb(fs.createReadStream(file)) as ReadableStream,
    duplex: 'half',
  } as RequestInit & { duplex: 'half' })
  const done = await put.json().catch(() => null) as { id?: string; error?: { message?: string } } | null
  if (!put.ok || !done?.id) throw new Error(`Google Drive: upload failed (${done?.error?.message ?? put.status})`)
  return done.id
}

export type DriveFile = { id: string; name: string; size: number; createdAt: string; trigger: string; merchantId: string | null }

/** Backups in Drive of one kind (and one restaurant). */
export async function listDrive(kind: BackupKind, merchantId: string | null): Promise<DriveFile[]> {
  const parent = await folderId()
  let q = `'${parent}' in parents and trashed=false and appProperties has { key='kind' and value='${kind}' }`
  if (merchantId) q += ` and appProperties has { key='merchantId' and value='${merchantId.replace(/[^0-9a-f-]/gi, '')}' }`
  const out: DriveFile[] = []
  let pageToken = ''
  do {
    const page = await call<{ files: { id: string; name: string; size?: string; createdTime: string; appProperties?: Record<string, string> }[]; nextPageToken?: string }>(
      `${API}/files?${new URLSearchParams({ q, fields: 'nextPageToken,files(id,name,size,createdTime,appProperties)', pageSize: '1000', ...(pageToken && { pageToken }) })}`)
    for (const f of page.files) out.push({ id: f.id, name: f.name, size: Number(f.size ?? 0), createdAt: f.appProperties?.createdAt ?? f.createdTime, trigger: f.appProperties?.trigger ?? 'manual', merchantId: f.appProperties?.merchantId || null })
    pageToken = page.nextPageToken ?? ''
  } while (pageToken)
  return out
}

export async function downloadFromDrive(id: string, target: string) {
  const res = await fetch(`${API}/files/${encodeURIComponent(id)}?alt=media`, { headers: { authorization: `Bearer ${await accessToken()}` } })
  if (!res.ok || !res.body) throw new Error(`Google Drive: download failed (${res.status})`)
  await pipeline(Readable.fromWeb(res.body as never), fs.createWriteStream(`${target}.part`))
  fs.renameSync(`${target}.part`, target)
}

export async function deleteFromDrive(id: string) {
  await call(`${API}/files/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
