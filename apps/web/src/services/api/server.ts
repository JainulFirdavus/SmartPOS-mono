import { serverApiUrl } from '@/config/api'

/** Server components call the API server directly (not through the browser's /api proxy). */
export async function serverApi<T>(path: string): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  try {
    const res = await fetch(`${serverApiUrl()}/api${path}`, { cache: 'no-store' })
    const data = await res.json().catch(() => null)
    if (!res.ok) return { ok: false, status: res.status, error: data?.error ?? 'Not available' }
    return { ok: true, data: data as T }
  } catch {
    return { ok: false, status: 503, error: 'The service is starting. Please refresh in a moment.' }
  }
}
