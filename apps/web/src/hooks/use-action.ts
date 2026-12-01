'use client'

import { useCallback, useState } from 'react'

/** Wraps an async action with busy state and toast-friendly error capture. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const run = useCallback(async <T,>(fn: () => Promise<T>, onError?: (e: Error) => void): Promise<T | undefined> => {
    setBusy(true)
    try {
      return await fn()
    } catch (e) {
      onError?.(e as Error)
      return undefined
    } finally {
      setBusy(false)
    }
  }, [])
  return { busy, run }
}

