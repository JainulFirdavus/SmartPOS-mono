'use client'

import type { RefObject } from 'react'
import type { OrderMenu, TableInfo } from '../menu.types'
import { BellIcon } from './icons'

type Props = {
  menu: OrderMenu
  table?: TableInfo
  image: string | null
  offerCount: number
  heroRef: RefObject<HTMLElement | null>
  onShowOffers: () => void
  onCall: (reason: 'waiter' | 'bill') => void
}

/** Top of the menu: cover photo, logo, name, table pill, offers pill, and "Call waiter" / "Ask for bill" at a table. */
export function MenuHero({ menu, table, image, offerCount, heroRef, onShowOffers, onCall }: Props) {
  return (
    <header className={`mb-hero ${image ? 'has-image' : ''}`} ref={heroRef}>
      {image && <img className="mb-hero-image" src={image} alt="" fetchPriority="high" />}
      <div className="mb-hero-shade" aria-hidden="true" />
      <div className="mb-hero-content">
        <div className="mb-hero-top">
          {menu.logoUrl ? <img className="mb-logo" src={menu.logoUrl} alt="" /> : <span className="mb-logo mb-logo-mark" aria-hidden="true">{menu.name.trim().charAt(0).toUpperCase() || '✦'}</span>}
          <span className="mbo-hero-actions">
            {table && <span className="mb-hero-pill mbo-table-pill">🍽 Table {table.name}</span>}
            {offerCount > 0 && <button type="button" className="mb-hero-pill" onClick={onShowOffers}><span aria-hidden="true">✦</span>{offerCount} {offerCount === 1 ? 'offer' : 'offers'}</button>}
          </span>
        </div>
        <span className="mb-kicker">Welcome to</span>
        <h1>{menu.name}</h1>
        {menu.description && <p>{menu.description}</p>}
        {table && (
          <div className="mbo-call">
            <button type="button" onClick={() => onCall('waiter')}><BellIcon /> Call waiter</button>
            <button type="button" onClick={() => onCall('bill')}>🧾 Ask for bill</button>
          </div>
        )}
      </div>
    </header>
  )
}
