'use client'

import type { RefObject, TouchEvent } from 'react'
import type { MenuPromotion } from '../types'
import type { OfferSheetState } from '../hooks/use-offer-sheet'
import { CloseIcon } from './icons'
import { OfferCard } from './offer-card'

type Props = {
  restaurantName: string
  promotions: MenuPromotion[]
  image: string | null
  state: OfferSheetState
  sheetRef: RefObject<HTMLElement | null>
  touch: { onTouchStart: (e: TouchEvent) => void; onTouchMove: (e: TouchEvent) => void; onTouchEnd: (e: TouchEvent) => void }
  onClose: () => void
}

/** Bottom sheet with today's offers, shown once when a guest opens the menu. Drag down or tap outside to close. */
export function OfferSheet({ restaurantName, promotions, image, state, sheetRef, touch, onClose }: Props) {
  const closing = state === 'closing' ? 'is-closing' : ''
  return (
    <div className={`mb-offer-backdrop ${closing}`} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className={`mb-offer-sheet ${closing}`} ref={sheetRef} role="dialog" aria-modal="true" aria-labelledby="mb-offer-sheet-title" {...touch}>
        <span className="mb-offer-sheet-grabber" aria-hidden="true" />
        <div className="mb-offer-sheet-head">
          <span className="mb-offer-sheet-icon" aria-hidden="true">✦</span>
          <div><span>Welcome to {restaurantName}</span><h2 id="mb-offer-sheet-title">{promotions.length === 1 ? 'Today’s offer' : `${promotions.length} offers for you`}</h2></div>
          <button type="button" className="mb-offer-sheet-close" aria-label="Close offers" autoFocus onClick={onClose}><CloseIcon /></button>
        </div>
        <div className={`mb-offer-sheet-list ${promotions.length > 1 ? 'mb-rail' : ''}`}>{promotions.map((p) => <OfferCard key={p.id} promotion={p} image={image} />)}</div>
        <button type="button" className="mb-offer-sheet-cta" onClick={onClose}>Browse the menu</button>
      </section>
    </div>
  )
}
