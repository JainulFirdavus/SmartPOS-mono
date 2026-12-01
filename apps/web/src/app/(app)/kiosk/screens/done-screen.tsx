'use client'

import { Check } from 'lucide-react'
import type { PlacedOrder } from '../kiosk.types'

type Props = { order: PlacedOrder; name: string; money: (n: number) => string; onNewOrder: () => void }

/** Order number screen. Says "pay at the counter" while the order waits for staff. Tap anywhere for a new order. */
export function DoneScreen({ order, name, money, onNewOrder }: Props) {
  return (
    <button className="grid h-full w-full place-items-center bg-gradient-to-br from-primary to-primary-deep p-10 text-center text-white" onClick={onNewOrder}>
      <div>
        <span className="mx-auto grid size-24 place-items-center rounded-full bg-white text-primary"><Check className="size-14" /></span>
        <div className="mt-8 text-2xl font-semibold text-white/85">Your order number</div>
        <div className="font-display text-[9rem] font-extrabold leading-none">{order.number}</div>
        <div className="mt-6 text-3xl font-bold">{order.status === 'pending' ? `Please pay ${money(order.total)} at the counter` : 'We are preparing your food'}</div>
        <div className="mt-3 text-xl text-white/80">Watch the screen for your number. Thank you{name ? `, ${name}` : ''}!</div>
        <div className="mt-10 text-lg text-white/60">Tap anywhere to start a new order</div>
      </div>
    </button>
  )
}
