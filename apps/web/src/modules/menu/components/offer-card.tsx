'use client'

import { useState } from 'react'
import type { CSSProperties } from 'react'
import type { MenuPromotion } from '../types'

/** One offer: label, title, description, promo code and a copy button. */
export function OfferCard({ promotion: p, image }: { promotion: MenuPromotion; image: string | null }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(p.promoCode || `${p.title} — ${p.discountLabel}`)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopied(false)
    }
  }
  return (
    <article className="mb-offer" style={{ '--mb-offer-image': image ? `url("${image}")` : 'none' } as CSSProperties}>
      <span className="mb-offer-eyebrow">Limited offer</span>
      <strong className="mb-offer-discount">{p.discountLabel}</strong>
      <h3>{p.title}</h3>
      {p.description && <p>{p.description}</p>}
      <div className="mb-offer-actions">
        {p.promoCode && <span className="mb-offer-code">{p.promoCode}</span>}
        <button type="button" onClick={() => void copy()}>{copied ? '✓ Copied' : p.promoCode ? 'Copy code' : 'Copy offer'}</button>
      </div>
    </article>
  )
}
