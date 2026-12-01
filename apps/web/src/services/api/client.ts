'use client'

import { API_PREFIX } from '@/config/api'
import { catalogEndpoints } from '../endpoints/catalog'

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string, public details?: any) {
    super(message)
  }
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; token?: string | null; headers?: Record<string, string> } = {}): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData
  const res = await fetch(`${API_PREFIX}${path}`, {
    method: opts.method ?? (opts.body === undefined ? 'GET' : 'POST'),
    headers: {
      ...(opts.body !== undefined && !isForm && { 'content-type': 'application/json' }),
      ...(opts.token && { authorization: `Bearer ${opts.token}` }),
      ...opts.headers,
    },
    body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
    cache: 'no-store',
  })
  const text = await res.text()
  let data: any = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new CustomEvent('rp:unauthorized', { detail: path }))
    throw new ApiError(res.status, data?.error ?? (res.status >= 500 ? 'The server is not responding. Please try again.' : `Request failed (${res.status})`), data?.code, data?.details)
  }
  return data as T
}

/** Downloads a file response (reports) with the given token. */
export async function download(path: string, token: string | null, fallbackName: string) {
  const res = await fetch(`${API_PREFIX}${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} })
  if (!res.ok) {
    const data = await res.json().catch(() => null)
    throw new ApiError(res.status, data?.error ?? 'Download failed', data?.code)
  }
  const blob = await res.blob()
  const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') || '')?.[1] || fallbackName
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function uploadImage(file: File, token: string | null) {
  const form = new FormData()
  form.append('file', file)
  return api<{ url: string }>(catalogEndpoints.uploads, { method: 'POST', body: form, token })
}
