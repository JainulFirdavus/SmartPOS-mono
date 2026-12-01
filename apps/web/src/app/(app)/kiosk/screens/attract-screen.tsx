'use client'

import { Expand, ShoppingBag, UtensilsCrossed } from 'lucide-react'
import type { KioskLayout } from '@rp/shared/features'
import { KioskChoice } from '../components/kiosk-item'
import { OfferSlide } from '../components/offer-slide'
import type { KioskRestaurant, Promo } from '../kiosk.types'
import type { OrderType } from '../use-kiosk'

type Props = { restaurant: KioskRestaurant; layout: KioskLayout; promos: Promo[]; slide: number; dineIn: boolean; onStart: (type?: OrderType) => void }

/** Welcome screen: photo, headline, rotating offer, "Eat here" / "Take away". Tapping anywhere starts. */
export function AttractScreen({ restaurant: r, layout, promos, slide, dineIn, onStart }: Props) {
  return (
    <div role="button" tabIndex={0} className="relative flex h-full w-full cursor-pointer flex-col items-center justify-end overflow-y-auto text-white [@media(max-height:820px)]:justify-center" onClick={() => onStart()} onKeyDown={(e) => e.key === 'Enter' && onStart()}>
      <div className="absolute inset-0 bg-gradient-to-br from-primary to-primary-deep" />
      {(r.kioskImageUrl || r.coverImageUrl) && <img src={r.kioskImageUrl || r.coverImageUrl!} alt="" className="absolute inset-0 size-full object-cover opacity-70" />}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      <div className="relative w-full max-w-3xl p-10 pb-16 text-center [@media(max-height:820px)]:py-6">
        {r.logoUrl
          ? <img src={r.logoUrl} alt="" className="mx-auto mb-6 size-28 rounded-[var(--k-r2)] bg-white object-cover shadow-2xl [@media(max-height:820px)]:hidden" />
          : <div className="mx-auto mb-6 grid size-28 place-items-center rounded-[var(--k-r2)] bg-white/20 font-display text-5xl font-extrabold backdrop-blur [@media(max-height:820px)]:hidden">{r.name.charAt(0)}</div>}
        <h1 className="font-display text-6xl font-extrabold leading-tight sm:text-7xl [@media(max-height:820px)]:text-5xl">{r.kioskHeadline || 'Order here'}</h1>
        <p className="mt-3 text-2xl text-white/85">{r.name}</p>
        {layout.attractOffers && promos.length > 0 && <OfferSlide promos={promos} slide={slide} />}
        <div className="mt-12 grid gap-4 sm:grid-cols-2 [@media(max-height:820px)]:mt-6" onClick={(e) => e.stopPropagation()}>
          {dineIn && <KioskChoice icon={<UtensilsCrossed className="size-12" />} label="Eat here" onClick={() => onStart('dine_in')} />}
          <KioskChoice icon={<ShoppingBag className="size-12" />} label="Take away" onClick={() => onStart('takeaway')} className={dineIn ? '' : 'sm:col-span-2'} />
        </div>
        <p className="mt-8 animate-pulse text-lg text-white/70">Tap to start</p>
      </div>
      <button className="absolute right-4 top-4 grid size-12 place-items-center rounded-2xl bg-black/30" aria-label="Full screen" onClick={(e) => { e.stopPropagation(); void document.documentElement.requestFullscreen?.() }}><Expand className="size-6" /></button>
    </div>
  )
}
