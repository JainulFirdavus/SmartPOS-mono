'use client'

import { Bell, ClipboardList, LayoutGrid, Lock, MoreVertical, Store, Wifi, WifiOff } from 'lucide-react'
import { Button, IconButton } from '@/components/ui'
import { cx } from '@/lib/format'
import { ORDER_TYPE_LABEL } from '../pos.constants'
import type { OrderType, PosModal } from '../pos.types'

type Props = {
  restaurantName: string
  orderType: OrderType
  /** Order type is fixed once a bill is open. */
  typeLocked: boolean
  onType: (t: OrderType) => void
  pendingCount: number
  billCount: number
  online: boolean
  userName?: string
  canLock: boolean
  onLock: () => void
  onOpen: (modal: PosModal) => void
}

/** Register top bar: order type, Tables, waiting orders, open bills, connection, menu and lock. */
export function PosHeader({ restaurantName, orderType, typeLocked, onType, pendingCount, billCount, online, userName, canLock, onLock, onOpen }: Props) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-sidebar px-3">
      <span className="hidden items-center gap-2 font-display font-extrabold sm:flex"><Store className="size-5 text-primary" />{restaurantName}</span>
      <div className="flex rounded-xl bg-surface-2 p-1">
        {(['dine_in', 'takeaway', 'delivery'] as const).map((t) => (
          <button key={t} disabled={typeLocked} onClick={() => onType(t)} className={cx('h-8 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition disabled:opacity-60', orderType === t ? 'bg-primary text-on-primary' : 'text-muted')}>{ORDER_TYPE_LABEL[t]}</button>
        ))}
      </div>
      <Button size="sm" variant="secondary" icon={<LayoutGrid className="size-4" />} onClick={() => onOpen('tables')}>Tables</Button>
      <Button size="sm" variant={pendingCount ? 'primary' : 'secondary'} className={pendingCount ? 'animate-ring' : ''} icon={<Bell className="size-4" />} onClick={() => onOpen('incoming')}>{pendingCount || ''}<span className="hidden md:inline">{pendingCount ? ' new' : 'Orders'}</span></Button>
      <Button size="sm" variant="secondary" icon={<ClipboardList className="size-4" />} onClick={() => onOpen('bills')} className="hidden sm:inline-flex">Bills {billCount}</Button>
      <div className="ml-auto flex items-center gap-1">
        {online ? <Wifi className="size-4 text-success" /> : <WifiOff className="size-4 text-danger" />}
        <span className="hidden text-sm font-semibold md:inline">{userName}</span>
        <IconButton label="Menu" onClick={() => onOpen('menu')}><MoreVertical className="size-5" /></IconButton>
        {canLock && <IconButton label="Lock" onClick={onLock}><Lock className="size-5" /></IconButton>}
      </div>
    </header>
  )
}
