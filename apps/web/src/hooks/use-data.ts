'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError } from '@/services/api'

/** GET a resource; `reload()` refetches. Skips while `token` is undefined (still loading) or when path is null. */
export function useData<T = any>(path: string | null, token: string | null | undefined, opts: { interval?: number } = {}) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(true)
  const current = useRef(path)
  current.current = path
  const load = useCallback(async () => {
    if (!path || token === undefined) return
    try {
      const d = await api<T>(path, { token })
      if (current.current === path) {
        setData(d)
        setError(null)
      }
    } catch (e) {
      if (current.current === path) setError(e as ApiError)
    } finally {
      if (current.current === path) setLoading(false)
    }
  }, [path, token])
  useEffect(() => {
    setLoading(true)
    void load()
  }, [load])
  useEffect(() => {
    if (!opts.interval) return
    const t = setInterval(() => void load(), opts.interval)
    return () => clearInterval(t)
  }, [load, opts.interval])
  return { data, error, loading, reload: load, setData }
}

