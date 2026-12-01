'use client'

import type { Promo } from '../kiosk.types'

/** The rotating "Today's offer" card on the welcome screen, with dots when there are several. */
export function OfferSlide({ promos, slide }: { promos: Promo[]; slide: number }) {
  const p = promos[slide % promos.length]
  return (
    <div key={p.id} className="animate-pop mx-auto mt-8 flex max-w-2xl items-center gap-5 rounded-[var(--k-r2)] border border-white/25 bg-white/15 p-5 text-left backdrop-blur-xl">
      {p.imageUrl ? <img src={p.imageUrl} alt="" className="size-24 shrink-0 rounded-3xl object-cover" /> : <span className="grid size-24 shrink-0 place-items-center rounded-3xl bg-white/20 text-5xl">{p.emoji}</span>}
      <div className="min-w-0">
        <div className="text-sm font-bold uppercase tracking-[.2em] text-white/75">Today’s offer</div>
        <div className="font-display text-4xl font-extrabold leading-tight">{p.discountLabel || p.title}</div>
        <div className="text-xl font-semibold">{p.discountLabel ? p.title : ''}</div>
        {p.description && <div className="mt-1 line-clamp-2 text-white/80">{p.description}</div>}
      </div>
      {promos.length > 1 && <div className="ml-auto flex shrink-0 flex-col gap-1.5">{promos.map((x, i) => <span key={x.id} className={`size-2 rounded-full ${i === slide % promos.length ? 'bg-white' : 'bg-white/40'}`} />)}</div>}
    </div>
  )
}
