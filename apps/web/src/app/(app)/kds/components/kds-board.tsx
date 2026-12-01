'use client'

import { ChefHat } from 'lucide-react'
import { ThemeRoot } from '@/components/theme'
import { Spinner } from '@/components/ui'
import { cx } from '@/lib/format'
import { AllDayPanel } from '../all-day'
import { GRID } from '../kds.constants'
import { useKitchenBoard } from '../use-kitchen-board'
import { ActiveTicket } from './active-ticket'
import { KdsHeader } from './kds-header'
import { ReadyTicket } from './ready-ticket'

/** Kitchen display: tickets as a grid (three sizes) or a list, with the optional "All day" totals panel. */
export function Kds({ token }: { token: string }) {
  const b = useKitchenBoard(token)
  const { tickets, kds } = b
  const active = (tickets ?? []).filter((t) => t.status !== 'ready')
  const ready = (tickets ?? []).filter((t) => t.status === 'ready')
  const list = kds.kdsView.layout === 'list'
  const grid = GRID[kds.kdsView.grid] ?? GRID.standard

  return (
    <ThemeRoot theme="kds" className="flex h-dvh flex-col overflow-hidden">
      <KdsHeader kds={kds} station={b.station} onPickStation={b.pickStation} cooking={active.length} ready={ready.length} totals={b.totals} onToggleTotals={b.toggleTotals} sound={b.sound} onToggleSound={b.toggleSound} />
      {!tickets ? <Spinner className="flex-1" /> : (
        <div className="flex min-h-0 flex-1">
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4">
            <div className={cx('grid content-start gap-4', list && 'grid-cols-1')} style={list ? undefined : { gridTemplateColumns: `repeat(auto-fill, minmax(${grid.min}px, 1fr))` }}>
              {active.map((t) => (
                <ActiveTicket key={t.id} ticket={t} kds={kds} now={b.now} list={list} grid={grid} showStation={b.station === 'all' && kds.stations.length > 1} picked={b.picked}
                  onTapItem={b.tapItem} onStart={b.startTicket} onReady={(x) => b.setTicketStatus(x, 'ready')} />
              ))}
              {ready.map((t) => <ReadyTicket key={t.id} ticket={t} kds={kds} list={list} grid={grid} onRecall={(x) => b.setTicketStatus(x, 'preparing')} />)}
              {!tickets.length && <div className="col-span-full grid w-full flex-1 place-items-center py-20 text-center text-muted"><div><ChefHat className="mx-auto size-16" /><div className="mt-3 text-2xl font-bold">All caught up</div><div>New tickets appear here with a sound.</div></div></div>}
            </div>
          </div>
          {b.totals && <AllDayPanel tickets={active} kds={kds} now={b.now} selected={b.picked} onSelect={b.setPicked} onBatch={(ids, action) => void b.batch(ids, action)} />}
        </div>
      )}
    </ThemeRoot>
  )
}
