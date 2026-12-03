'use client'

import { useCallback, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { useRouter } from 'next/navigation'
import { API_PREFIX } from '@/config/api'
import { ordersEndpoints } from '@/services/endpoints'
import { useCategoryScroll } from '../hooks/use-category-scroll'
import { useGuestCart } from '../hooks/use-guest-cart'
import { useModalLock } from '../hooks/use-modal-lock'
import { useOfferSheet } from '../hooks/use-offer-sheet'
import { resolveMenuTheme } from '../menu-themes'
import type { MenuDish, OrderMenu, Selected, TableInfo } from '../menu.types'
import type { MenuCategory } from '../types'
import { AddButton } from './add-button'
import { CartSheet } from './cart-sheet'
import { CategoryChips } from './category-chips'
import { DishSheet } from './dish-sheet'
import { FeaturedRail } from './featured-rail'
import { GuestCartBar } from './guest-cart-bar'
import { MenuHero } from './menu-hero'
import { MenuSections } from './menu-sections'
import { OfferCard } from './offer-card'
import { OfferSheet } from './offer-sheet'
import { PriceText } from './price'
import { StickyBar } from './sticky-bar'

/** The guest menu (MenuLister UI). With a `table`, guests can also add dishes, call a waiter and place an order; otherwise `notice` says how to order. */
export function MenuBrowseView({ menu, table, notice }: { menu: OrderMenu; table?: TableInfo; notice?: string }) {
  const router = useRouter()
  const categoryPosition = menu.categoryPosition === 'BOTTOM' || menu.categoryPosition === 'SIDE' ? menu.categoryPosition : 'TOP'
  const categoryImages = menu.categoryImages !== false
  const circle = menu.categoryStyle === 'CIRCLE' && categoryImages
  const menuTheme = resolveMenuTheme(menu.menuTheme)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Selected | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const cart = useGuestCart(menu, table)

  /* ---- what to show ---- */
  const categories = useMemo(() => menu.categories.filter((category) => category.items.length > 0), [menu.categories])
  const query = search.trim().toLocaleLowerCase()
  const filtered = useMemo(() => categories.map((category) => ({
    ...category,
    items: category.items.filter((item) => !query || [item.name, item.description, category.name, ...(item.tags || [])].some((value) => value?.toLocaleLowerCase().includes(query))),
  })).filter((category) => category.items.length > 0), [categories, query])
  const featured = useMemo(() => categories.flatMap((category) => category.items.filter((item) => item.isPopular || item.isChefSpecial).map((item) => ({ item, category }))).slice(0, 10), [categories])
  const promotions = menu.promotions || []
  const heroImage = (menu.coverImageEnabled && menu.coverImageUrl) || (menu.menuHeaderImageEnabled && menu.menuHeaderImageUrl) || null
  const offerImage = heroImage || categories.flatMap((category) => category.items).find((item) => item.imageUrl)?.imageUrl || null
  const money = useCallback((amount: number) => new Intl.NumberFormat('en', { style: 'currency', currency: menu.currency }).format(amount), [menu.currency])

  const scroll = useCategoryScroll(filtered, categoryPosition)
  const offers = useOfferSheet(menu.slug, promotions.length)
  const closeSheets = useCallback(() => { setSelected(null); setCartOpen(false) }, [])
  useModalLock(!!selected || cartOpen, closeSheets)

  /* ---- actions ---- */
  const quickAdd = (item: MenuDish, category: MenuCategory) => {
    if (item.isAvailable === false) return
    if (cart.groupsFor(item).length) return setSelected({ item, category }) // has options: open the dish
    cart.addLine(item, 1, [], '')
  }
  const addButton = (item: MenuDish, category: MenuCategory) =>
    table && item.isAvailable !== false ? <AddButton item={item} qty={cart.qtyOf(item.id)} onAdd={() => quickAdd(item, category)} /> : null
  const callWaiter = async (reason: 'waiter' | 'bill') => {
    if (!table) return
    const res = await fetch(`${API_PREFIX}${ordersEndpoints.publicTableCall(table.token)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reason }) })
    cart.flash(res.ok ? (reason === 'bill' ? 'We will bring your bill shortly' : 'A waiter is on the way') : 'Please try again in a moment')
  }

  const chips = (variant: 'rail' | 'side') => (
    <CategoryChips categories={query ? filtered : categories} active={scroll.active} onJump={scroll.jumpTo} trackRef={scroll.chipTrack} variant={variant} circle={circle} images={categoryImages} docked={categoryPosition === 'BOTTOM'} />
  )
  const mainClass = [
    'mb', `mb-theme-${menuTheme.toLowerCase()}`, `mb-text-${(menu.menuFontSize || 'MEDIUM').toLowerCase()}`, `mb-img-${(menu.dishImageSize || 'MEDIUM').toLowerCase()}`,
    categoryPosition === 'BOTTOM' && 'mb-has-dock', categoryPosition === 'SIDE' && 'mb-has-side', categoryPosition === 'BOTTOM' && circle && 'mb-has-tall-dock',
    table && 'mbo-ordering', cart.count && 'mbo-has-cart',
  ].filter(Boolean).join(' ')
  const mainStyle = {
    '--mb-accent': menu.accentColor,
    '--mb-bg-image': menu.menuBackgroundImageEnabled && menu.menuBackgroundUrl ? `url("${menu.menuBackgroundUrl}")` : 'none',
    '--mb-bg-opacity': typeof menu.menuBackgroundOpacity === 'number' ? menu.menuBackgroundOpacity : 0.18,
  } as CSSProperties

  return (
    <main className={mainClass} style={mainStyle}>
      {menuTheme === 'AURORA' && <div className="mb-aurora" aria-hidden="true"><i /><i /><i /></div>}
      {menuTheme === 'GRAPHIC' && <div className="mb-graphic" aria-hidden="true"><i /><i /><i /></div>}
      <MenuHero menu={menu} table={table} notice={notice} image={heroImage} offerCount={promotions.length} heroRef={scroll.heroRef} onShowOffers={offers.open} onCall={(r) => void callWaiter(r)} />
      <StickyBar menu={menu} compact={scroll.compactHeader} search={search} onSearch={setSearch} stickyRef={scroll.stickyRef} chips={categoryPosition === 'TOP' ? chips('rail') : undefined} />

      <div className="mb-body">
        {!query && promotions.length > 0 && (
          <section className="mb-section mb-offers" id="offers" aria-labelledby="mb-offers-title">
            <div className="mb-section-head"><div><span>Just for you</span><h2 id="mb-offers-title">Offers & promotions</h2></div></div>
            <div className="mb-rail">{promotions.map((p) => <OfferCard key={p.id} promotion={p} image={offerImage} />)}</div>
          </section>
        )}
        {!query && featured.length > 0 && <FeaturedRail menu={menu} featured={featured} money={money} onOpen={setSelected} addButton={addButton} />}
        <MenuSections menu={menu} categories={filtered} query={query} search={search} onClearSearch={() => setSearch('')} sideNav={categoryPosition === 'SIDE' ? chips('side') : undefined} money={money} onOpen={setSelected} addButton={addButton} />
        <footer className="mb-footer"><strong>{menu.name}</strong><small>Ask our team about allergens or dietary needs.</small></footer>
      </div>

      {categoryPosition === 'BOTTOM' && chips('rail')}
      {table && cart.count > 0 && !cartOpen && <GuestCartBar count={cart.count} total={money(cart.total)} onOpen={() => setCartOpen(true)} />}
      {cart.toast && <div className="mbo-toast" role="status">{cart.toast}</div>}

      {offers.state !== 'closed' && <OfferSheet restaurantName={menu.name} promotions={promotions} image={offerImage} state={offers.state} sheetRef={offers.sheetRef} touch={offers.touch} onClose={offers.close} />}
      {selected && (
        <DishSheet selected={selected} groups={cart.groupsFor(selected.item)} ordering={!!table} priceText={(i) => <PriceText item={i} money={money} />} money={money}
          onClose={() => setSelected(null)} onAdd={(qty, mods, note) => { cart.addLine(selected.item, qty, mods, note); setSelected(null) }} />
      )}
      {table && cartOpen && (
        <CartSheet table={table} cart={cart.cart} setCart={cart.setCart} money={money} total={cart.total} onClose={() => setCartOpen(false)}
          onPlaced={(token) => { cart.clear(); router.push(`/order/${token}`) }} />
      )}
    </main>
  )
}
