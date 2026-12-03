'use client'

import { useMemo, useRef, useState } from 'react'
import { Spinner } from '@/components/ui'
import { OnScreenKeyboard, type KeyboardSize } from '@/components/on-screen-keyboard'
import { ThemeRoot, type Appearance } from '@/components/theme'
import { cx } from '@/lib/format'
import { CartPanel } from './components/cart/cart-panel'
import { MobileCart } from './components/cart/mobile-cart'
import { CategoryChipBar, CategoryRail } from './components/category-nav'
import { NameGrid, sectionId } from './components/name-grid'
import { PosHeader } from './components/pos-header'
import { ProductGrid } from './components/product-grid'
import { ProductSearch } from './components/product-search'
import { RegisterModals } from './components/register-modals'
import { TableCalls } from './components/table-calls'
import { useCardScanner } from './hooks/use-card-scanner'
import { useCustomerDisplay } from './hooks/use-customer-display'
import { keyboardOn, useKeyboardPref } from './hooks/use-keyboard-pref'
import { useRegisterData } from './hooks/use-register-data'
import { useRegisterOrder } from './hooks/use-register-order'
import { posLayoutClasses } from './pos.constants'

type Props = { token: string; mode: 'staff' | 'owner'; deviceType: string; deviceId?: string; onLock: () => void }

/** The POS register: categories, dishes, the order panel, and every register popup. Works on a phone as Mobile POS. */
export default function Terminal({ token, mode, deviceType, deviceId, onLock }: Props) {
  const data = useRegisterData({ token, deviceType, deviceId, onLock })
  const o = useRegisterOrder(data, token)
  const display = useCustomerDisplay(data, o, deviceId)
  const [cat, setCat] = useState('all')
  const [q, setQ] = useState('')
  const [keyboardPref] = useKeyboardPref()
  const { boot, menu } = data
  const scroller = useRef<HTMLDivElement>(null)
  const jumping = useRef(0)
  const names = o.settings?.posLayout?.view === 'names'
  // RFID card reader: works on the register and over the Tables / Bills popups, not while paying or editing.
  useCardScanner((uid) => void o.tapCard(uid), !!boot && (!o.modal || o.modal === 'tables' || o.modal === 'bills'))

  const items = useMemo(() => {
    const all = (menu?.categories ?? []).flatMap((c) => c.items)
    const query = q.trim().toLowerCase()
    if (query) return all.filter((i) => i.name.toLowerCase().includes(query) || i.sku?.toLowerCase() === query)
    if (cat === 'all') return all.filter((i) => i.isPopular).concat(all.filter((i) => !i.isPopular)).slice(0, 400)
    return menu?.categories.find((c) => c.id === cat)?.items ?? []
  }, [menu, cat, q])

  /** Name grid: every category, in portal order; a search keeps only the matching dishes in each. */
  const sections = useMemo(() => {
    const query = q.trim().toLowerCase()
    const cats = menu?.categories ?? []
    if (!query) return cats
    return cats.map((c) => ({ ...c, items: c.items.filter((i) => i.name.toLowerCase().includes(query) || i.sku?.toLowerCase() === query) }))
  }, [menu, q])

  if (!boot || !menu || !o.settings) return <ThemeRoot theme="pos"><Spinner className="min-h-dvh" label="Opening the register…" /></ThemeRoot>

  const settings = o.settings
  const posLook = (settings.appearance as { pos?: Appearance } | undefined)?.pos
  const glass = !!(settings.appearance as { glassPopups?: boolean } | undefined)?.glassPopups
  const aurora = posLook?.style === 'aurora'
  const preset = !aurora && settings.posTheme && settings.posTheme !== 'service' ? settings.posTheme : undefined
  const layout = settings.posLayout ?? {}
  const sizes = posLayoutClasses(layout)
  const canLock = mode === 'staff'
  const lock = () => { o.reset(); onLock() }
  const pickCategory = (id: string) => {
    setCat(id)
    setQ('')
    if (!names) return
    // Jump to that category's block; the scroll spy waits until the jump ends.
    jumping.current = Date.now() + 700
    requestAnimationFrame(() => document.getElementById(sectionId(id))?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  /** Name grid: light up the category whose block is at the top of the scroll. */
  const spy = () => {
    const box = scroller.current
    if (!names || !box || Date.now() < jumping.current) return
    const top = box.getBoundingClientRect().top + 8
    let current: string | undefined
    for (const el of box.querySelectorAll<HTMLElement>('[data-category]')) {
      if (el.getBoundingClientRect().top <= top) current = el.dataset.category
      else break
    }
    current ??= box.querySelector<HTMLElement>('[data-category]')?.dataset.category
    if (current && current !== cat) setCat(current)
  }
  const selected = names && cat === 'all' ? (menu.categories[0]?.id ?? 'all') : cat
  const cartPanel = <CartPanel o={o} isWaiter={data.me?.role === 'waiter'} />

  return (
    <ThemeRoot theme="pos" preset={preset} appearance={aurora ? posLook : undefined} glass={glass} className="flex h-dvh flex-col overflow-hidden pb-[var(--osk-h,0px)]">
      <PosHeader restaurantName={menu.restaurant.name} orderType={o.orderType} typeLocked={!!o.bill} onType={o.chooseType} pendingCount={boot.pendingOrders.length} billCount={boot.bills.length}
        online={data.online} userName={data.me?.name} canLock={canLock} onLock={lock} onOpen={o.setModal} />
      {data.calls.length > 0 && <TableCalls calls={data.calls} onDismiss={data.dismissCall} />}

      <div className="flex min-h-0 flex-1">
        <CategoryRail categories={menu.categories} selected={selected} searching={!!q && !names} noPopular={names} onSelect={pickCategory} className={cx(sizes.rail, sizes.menuPos === 'left' && 'md:flex')} />
        <main className="flex min-w-0 flex-1 flex-col">
          <ProductSearch value={q} onChange={setQ} onCustom={() => o.setModal('custom')} />
          <CategoryChipBar categories={menu.categories} selected={selected} searching={!!q && !names} noPopular={names} onSelect={pickCategory} chipClass={sizes.chip} className={cx('pb-2', sizes.menuPos !== 'top' && 'md:hidden')} />
          <div ref={scroller} onScroll={names ? spy : undefined} className="relative min-h-0 flex-1 overflow-y-auto px-3 pb-28 scroll-thin lg:pb-3">
            {names
              ? <NameGrid categories={sections} cart={o.cart} layout={layout} money={o.money} onAdd={o.addItem} />
              : <ProductGrid items={items} cart={o.cart} layout={layout} money={o.money} onAdd={o.addItem} />}
          </div>
          {sizes.menuPos === 'bottom' && <CategoryChipBar categories={menu.categories} selected={selected} searching={!!q && !names} noPopular={names} onSelect={pickCategory} chipClass={sizes.chip} className="hidden border-t border-line bg-sidebar py-2.5 md:flex" />}
        </main>
        <aside className={cx('hidden shrink-0 border-l border-line bg-surface lg:block', sizes.cart)}>{cartPanel}</aside>
      </div>

      <MobileCart count={o.itemCount} label={o.contextLabel} total={o.money(o.preview?.total ?? 0)} open={o.cartOpen} onOpen={() => o.setCartOpen(true)} onClose={() => o.setCartOpen(false)}>{cartPanel}</MobileCart>
      <OnScreenKeyboard enabled={keyboardOn(keyboardPref, layout.keyboard)} size={(layout.keyboardSize ?? 'md') as KeyboardSize} />
      <RegisterModals data={data} o={o} menu={menu} deviceId={deviceId} canLock={canLock} onLock={lock} onPay={(p) => o.pay(p, display.saleComplete)} onPromptPayment={display.promptPayment} />
    </ThemeRoot>
  )
}
