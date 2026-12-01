'use client'

import type { Promo } from '../kiosk.types'
import { offerBackground } from '../kiosk.utils'

/** "Today's offers" cards above the dishes; tapping one opens its details. */
export function OffersRow({ promos, onOpen }: { promos: Promo[]; onOpen: (p: Promo) => void }) {
  return (
    <section className="mb-7">
      <h2 className="mb-3 font-display text-2xl font-extrabold">✨ Today’s offers</h2>
      <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none">
        {promos.map((p) => (
          <button key={p.id} onClick={() => onOpen(p)} className="relative flex min-h-36 w-80 shrink-0 flex-col justify-end overflow-hidden rounded-[var(--k-r)] p-5 text-left text-white shadow-card transition active:scale-[.98]" style={{ background: offerBackground(p) }}>
            {!p.imageUrl && <span className="absolute right-4 top-3 text-5xl">{p.emoji}</span>}
            <span className="font-display text-3xl font-extrabold leading-none">{p.discountLabel || p.title}</span>
            <span className="mt-1 text-lg font-bold">{p.discountLabel ? p.title : ''}</span>
            {p.promoCode && <span className="mt-2 w-fit rounded-full bg-white/25 px-3 py-1 text-xs font-bold tracking-widest">CODE {p.promoCode}</span>}
          </button>
        ))}
      </div>
    </section>
  )
}
