'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { AuthShell } from '@/components/auth-shell'
import { Button, Field, Input } from '@/components/ui'
import { api, claimsOf, getToken, setToken } from '@/services/api'
import { identityEndpoints } from '@/services/endpoints'

type Session = { token: string; user: { role: string } }
/** Super admins with sign-in codes on get this instead of a token: a code was sent by email or SMS. */
type Challenge = { otpRequired: true; challengeId: string; channel: 'email' | 'sms'; sentTo: string; expiresInSeconds: number; resendInSeconds: number }

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [challenge, setChallenge] = useState<Challenge | null>(null)
  const [code, setCode] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const c = claimsOf(getToken('user'))
    if (c) router.replace(c.role === 'super_admin' ? '/super' : '/portal')
  }, [router])

  // Countdown for "Send a new code".
  useEffect(() => {
    if (resendIn <= 0) return
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [resendIn])

  const signedIn = (r: Session) => {
    if (!['super_admin', 'owner', 'manager'].includes(r.user.role)) throw new Error('This account signs in with a PIN on a POS or kitchen screen.')
    setToken('user', r.token)
    setToken('support', null)
    router.push(r.user.role === 'super_admin' ? '/super' : '/portal')
  }

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await work()
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  const submitPassword = (e: React.FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const r = await api<Session | Challenge>(identityEndpoints.login, { body: { email, password } })
      if ('otpRequired' in r) {
        setChallenge(r)
        setResendIn(r.resendInSeconds)
        setCode('')
        setBusy(false)
        return
      }
      signedIn(r)
    })
  }

  const submitCode = (e: React.FormEvent) => {
    e.preventDefault()
    if (!challenge) return
    void run(async () => signedIn(await api<Session>(identityEndpoints.loginVerify, { body: { challengeId: challenge.challengeId, code } })))
  }

  const resend = () => {
    if (!challenge) return
    void run(async () => {
      const r = await api<Challenge>(identityEndpoints.loginResend, { body: { challengeId: challenge.challengeId } })
      setChallenge(r)
      setResendIn(r.resendInSeconds)
      setCode('')
      setBusy(false)
    })
  }

  const startOver = () => {
    setChallenge(null)
    setCode('')
    setPassword('')
    setError(null)
  }

  if (challenge) {
    return (
      <AuthShell title="Check your code" subtitle={`We sent a 6-digit code ${challenge.channel === 'email' ? 'by email to' : 'by SMS to'} ${challenge.sentTo}. It expires in ${Math.round(challenge.expiresInSeconds / 60)} minutes.`}>
        <form onSubmit={submitCode} className="grid gap-4">
          <Field label="Sign-in code">
            <Input inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="text-center font-display text-2xl tracking-[.5em]" placeholder="••••••" />
          </Field>
          {error && <div className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{error}</div>}
          <Button type="submit" size="lg" loading={busy} disabled={code.length !== 6}>Verify and sign in</Button>
        </form>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
          <button type="button" className="font-bold text-primary disabled:text-faint" disabled={busy || resendIn > 0} onClick={resend}>
            {resendIn > 0 ? `Send a new code in ${resendIn}s` : 'Send a new code'}
          </button>
          <button type="button" className="text-muted hover:text-ink" onClick={startOver}>Use a different account</button>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your restaurant portal.">
      <form onSubmit={submitPassword} className="grid gap-4">
        <Field label="Email"><Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus /></Field>
        <Field label="Password"><Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        {error && <div className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{error}</div>}
        <Button type="submit" size="lg" loading={busy}>Sign in</Button>
      </form>
      <div className="mt-8 grid gap-3 text-sm text-muted">
        <p>New restaurant? <Link href="/signup" className="font-bold text-primary">Start a 30-day free trial</Link></p>
        <p>Setting up a POS, kiosk or kitchen screen? <Link href="/pair" className="font-bold text-primary">Pair this device</Link></p>
      </div>
    </AuthShell>
  )
}
