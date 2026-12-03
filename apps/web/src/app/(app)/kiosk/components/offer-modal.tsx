'use client'

import { Button } from '@/components/ui'
import type { Promo } from '../kiosk.types'

/** Details of one offer, with its promo code to show at the counter. */
export function OfferModal({ offer, onClose }: { offer: Promo; onClose: () => void }) {
  return (
    <div className="rp-scrim fixed inset-0 z-40 grid place-items-center bg-black/50 p-6" onClick={onClose}>
      <div className="rp-popup animate-pop w-full max-w-xl overflow-hidden rounded-[var(--k-r2)] bg-surface text-center" onClick={(e) => e.stopPropagation()}>
        <div className="grid h-56 place-items-center text-white" style={{ background: offer.imageUrl ? `url(${offer.imageUrl}) center/cover` : `linear-gradient(135deg, ${offer.color || 'var(--primary)'}, #000a)` }}>{!offer.imageUrl && <span className="text-8xl">{offer.emoji}</span>}</div>
        <div className="p-8">
          <div className="font-display text-5xl font-extrabold text-primary">{offer.discountLabel}</div>
          <div className="mt-2 font-display text-3xl font-extrabold">{offer.title}</div>
          {offer.description && <p className="mt-3 text-xl text-muted">{offer.description}</p>}
          {offer.promoCode && <div className="mx-auto mt-5 w-fit rounded-2xl border-2 border-dashed border-primary px-6 py-3 font-display text-2xl font-extrabold tracking-widest">{offer.promoCode}</div>}
          <p className="mt-4 text-muted">Show this at the counter when you pay.</p>
          <Button size="xl" className="mt-6 !h-16 w-full !text-xl" onClick={onClose}>Continue ordering</Button>
        </div>
      </div>
    </div>
  )
}
