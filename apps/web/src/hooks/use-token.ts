'use client'

import { useEffect, useState } from 'react'
import { getToken, type SessionKind } from '@/services/api'

/** Reads a stored session token and follows changes (sign in / out in another component or tab). */
export function useToken(kind: SessionKind) {
  const [token, setTok] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    const read = () => setTok(getToken(kind))
    read()
    window.addEventListener('rp:session', read)
    window.addEventListener('storage', read)
    return () => {
      window.removeEventListener('rp:session', read)
      window.removeEventListener('storage', read)
    }
  }, [kind])
  return token
}

