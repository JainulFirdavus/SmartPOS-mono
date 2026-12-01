'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, TouchEvent as ReactTouchEvent } from 'react'
import { useRouter } from 'next/navigation'
import type { MenuCategory, MenuItem, PublicMenu } from '../types'
import { resolveMenuTheme } from '../menu-themes'
import type { CartLine, MenuDish, ModifierGroup, OrderMenu, Selected, TableInfo } from '../menu.types'
import { PRICE_UNIT_LABEL, categorySymbol, pricing } from '../menu.utils'
import { BagIcon, BellIcon, ChefIcon, CloseIcon, FlagIcons, PlusIcon, SearchIcon } from './icons'
import { DishBadges, DishImage } from './dish-parts'
import { DishSheet } from './dish-sheet'
import { CartSheet } from './cart-sheet'

export function MenuBrowseView({ menu, table }: { menu: OrderMenu; table?: TableInfo }) {
  const router = useRouter()
  const dishLayout = menu.dishLayout || 'LIST'
  const dishGridColumns = menu.dishGridColumns === 3 ? 3 : 2
  const categoryPosition = menu.categoryPosition === 'BOTTOM' || menu.categoryPosition === 'SIDE' ? menu.categoryPosition : 'TOP'
  const categoryImages = menu.categoryImages !== false
  const categoryStyle = menu.categoryStyle === 'CIRCLE' && categoryImages ? 'CIRCLE' : 'PILL'
  const menuTheme = resolveMenuTheme(menu.menuTheme)
  const menuBackgroundOpacity = typeof menu.menuBackgroundOpacity === 'number' ? menu.menuBackgroundOpacity : 0.18
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [compactHeader, setCompactHeader] = useState(false)
  const [selected, setSelected] = useState<Selected | null>(null)
  const [copiedPromotion, setCopiedPromotion] = useState<string | null>(null)
  const [offerSheet, setOfferSheet] = useState<'closed' | 'open' | 'closing'>('closed')
  const offerSheetRef = useRef<HTMLElement>(null)
  const dragStart = useRef<number | null>(null)
  const heroRef = useRef<HTMLElement>(null)
  const stickyRef = useRef<HTMLDivElement>(null)
  const chipTrack = useRef<HTMLDivElement>(null)
  const scrollLock = useRef(0)

  /* ---- ordering state ---- */
  const cartKey = table ? `rp.cart.${table.token}` : ''
  const [cart, setCart] = useState<CartLine[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  useEffect(() => {
    if (!cartKey) return
    try { setCart(JSON.parse(localStorage.getItem(cartKey) || '[]')) } catch { /* ignore */ }
  }, [cartKey])
  useEffect(() => {
    if (!cartKey) return
    try { localStorage.setItem(cartKey, JSON.stringify(cart)) } catch { /* ignore */ }
  }, [cart, cartKey])
  const flash = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2200)
  }, [])
  const qtyOf = useCallback((itemId: string) => cart.filter((l) => l.itemId === itemId).reduce((s, l) => s + l.qty, 0), [cart])
  const cartCount = cart.reduce((s, l) => s + l.qty, 0)
  const cartTotal = Math.round(cart.reduce((s, l) => s + l.unit * l.qty, 0) * 100) / 100
  const groupsFor = useCallback((item: MenuDish) => (item.modifierGroupIds ?? []).map((id) => menu.modifierGroups?.find((g) => g.id === id)).filter(Boolean) as ModifierGroup[], [menu.modifierGroups])

  const addLine = useCallback((item: MenuDish, qty: number, modifierIds: string[], note: string) => {
    const { sale } = pricing(item)
    const mods = groupsFor(item).flatMap((g) => g.modifiers).filter((m) => modifierIds.includes(m.id))
    const unit = Math.round((sale + mods.reduce((s, m) => s + m.priceDelta, 0)) * 100) / 100
    const key = `${item.id}|${[...modifierIds].sort().join(',')}|${note.trim()}`
    setCart((c) => {
      const found = c.find((l) => l.key === key)
      if (found) return c.map((l) => (l.key === key ? { ...l, qty: Math.min(99, l.qty + qty) } : l))
      return [...c, { key, itemId: item.id, name: item.name, qty, unit, modifierIds, modifierNames: mods.map((m) => m.name), note: note.trim() }]
    })
    flash(`Added ${qty} × ${item.name}`)
  }, [groupsFor, flash])

  const quickAdd = (item: MenuDish, category: MenuCategory) => {
    if (item.isAvailable === false) return
    const groups = groupsFor(item)
    if (groups.some((g) => g.minSelect > 0) || groups.length) return setSelected({ item, category })
    addLine(item, 1, [], '')
  }

  const categories = useMemo(() => menu.categories.filter((category) => category.items.length > 0), [menu.categories])
  const query = search.trim().toLocaleLowerCase()
  const filteredCategories = useMemo(() => categories.map((category) => ({
    ...category,
    items: category.items.filter((item) => !query || [item.name, item.description, category.name, ...(item.tags || [])].some((value) => value?.toLocaleLowerCase().includes(query))),
  })).filter((category) => category.items.length > 0), [categories, query])
  const featured = useMemo(() => categories.flatMap((category) => category.items.filter((item) => item.isPopular || item.isChefSpecial).map((item) => ({ item, category }))).slice(0, 10), [categories])
  const resultCount = filteredCategories.reduce((count, category) => count + category.items.length, 0)
  const promotions = menu.promotions || []
  const heroImage = (menu.coverImageEnabled && menu.coverImageUrl) || (menu.menuHeaderImageEnabled && menu.menuHeaderImageUrl) || null
  const offerImage = heroImage || categories.flatMap((category) => category.items).find((item) => item.imageUrl)?.imageUrl || null
  const money = useCallback((amount: number) => new Intl.NumberFormat('en', { style: 'currency', currency: menu.currency }).format(amount), [menu.currency])
  const priceText = useCallback((item: MenuItem) => {
    const { sale, saleMax, original, originalMax, discount } = pricing(item)
    const plain = (amount: number) => amount.toFixed(2)
    const unit = PRICE_UNIT_LABEL[item.priceUnit || '']
    return <>
      <span className="mb-price-value">{money(sale)}{saleMax != null && <>–{plain(saleMax)}</>}{unit && <small className="mb-price-unit"> / {unit}</small>}</span>
      {discount > 0 && <del>{money(original)}{originalMax != null && <>–{plain(originalMax)}</>}</del>}
    </>
  }, [money])
  const spokenPrice = useCallback((item: MenuItem) => {
    const { sale, saleMax } = pricing(item)
    const unit = item.priceUnit === 'SET' ? ' per set' : item.priceUnit === 'PIECE' ? ' per piece' : ''
    return `${money(sale)}${saleMax != null ? ` to ${money(saleMax)}` : ''}${unit}`
  }, [money])

  const stickyOffset = useCallback(() => stickyRef.current?.offsetHeight || 0, [])

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const heroBottom = heroRef.current?.getBoundingClientRect().bottom ?? 0
      setCompactHeader(heroBottom < 40)
      if (Date.now() < scrollLock.current) return
      const line = stickyOffset() + 24
      let current: string | null = null
      for (const category of filteredCategories) {
        const section = document.getElementById(`cat-${category.id}`)
        if (section && section.getBoundingClientRect().top <= line) current = category.id
      }
      setActiveCategory(current ?? filteredCategories[0]?.id ?? null)
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (frame) cancelAnimationFrame(frame) }
  }, [filteredCategories, stickyOffset])

  useEffect(() => {
    const track = chipTrack.current
    const chip = activeCategory ? track?.querySelector<HTMLElement>(`[data-chip="${activeCategory}"]`) : null
    if (!track || !chip) return
    if (categoryPosition === 'SIDE') {
      track.scrollTo({ top: Math.max(0, chip.offsetTop - (track.clientHeight - chip.offsetHeight) / 2), behavior: 'smooth' })
      return
    }
    track.scrollTo({ left: Math.max(0, chip.offsetLeft - (track.clientWidth - chip.offsetWidth) / 2), behavior: 'smooth' })
  }, [activeCategory, categoryPosition])

  useEffect(() => {
    const sticky = stickyRef.current
    const main = sticky?.closest<HTMLElement>('.mb')
    if (categoryPosition !== 'SIDE' || !sticky || !main) return
    const sync = () => main.style.setProperty('--mb-sticky-h', `${sticky.offsetHeight}px`)
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(sticky)
    return () => observer.disconnect()
  }, [categoryPosition])

  function jumpToCategory(id: string) {
    const section = document.getElementById(`cat-${id}`)
    if (!section) return
    setActiveCategory(id)
    scrollLock.current = Date.now() + 800
    window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY - (stickyOffset() + 12), behavior: 'smooth' })
  }

  async function copyPromotion(id: string, code: string | null | undefined, title: string, discountLabel: string) {
    try {
      await navigator.clipboard.writeText(code || `${title} — ${discountLabel}`)
      setCopiedPromotion(id)
      window.setTimeout(() => setCopiedPromotion((current) => (current === id ? null : current)), 2200)
    } catch {
      setCopiedPromotion(null)
    }
  }

  useEffect(() => {
    if (!selected && !cartOpen) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setSelected(null); setCartOpen(false) } }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape) }
  }, [selected, cartOpen])

  useEffect(() => {
    if (!promotions.length) return
    const key = `mb-offers-seen:${menu.slug}`
    try { if (sessionStorage.getItem(key)) return } catch { /* storage blocked */ }
    const timer = window.setTimeout(() => {
      try { sessionStorage.setItem(key, '1') } catch { /* ignore */ }
      setOfferSheet('open')
    }, 650)
    return () => window.clearTimeout(timer)
  }, [promotions.length, menu.slug])

  const closeOffers = useCallback(() => {
    setOfferSheet((state) => (state === 'open' ? 'closing' : state))
    window.setTimeout(() => setOfferSheet('closed'), 280)
  }, [])

  useEffect(() => {
    if (offerSheet !== 'open') return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') closeOffers() }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape) }
  }, [offerSheet, closeOffers])

  function onSheetTouchStart(event: ReactTouchEvent) {
    const sheet = offerSheetRef.current
    if (sheet && sheet.scrollTop <= 0) dragStart.current = event.touches[0].clientY
  }
  function onSheetTouchMove(event: ReactTouchEvent) {
    const sheet = offerSheetRef.current
    if (dragStart.current === null || !sheet) return
    sheet.style.transition = 'none'
    sheet.style.transform = `translateY(${Math.max(0, event.touches[0].clientY - dragStart.current)}px)`
  }
  function onSheetTouchEnd(event: ReactTouchEvent) {
    const sheet = offerSheetRef.current
    if (dragStart.current === null || !sheet) return
    const distance = event.changedTouches[0].clientY - dragStart.current
    dragStart.current = null
    sheet.style.transition = ''
    sheet.style.transform = ''
    if (distance > 90) closeOffers()
  }

  async function callWaiter(reason: 'waiter' | 'bill') {
    if (!table) return
    const res = await fetch(`/api/orders/public/tables/${table.token}/call`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reason }) })
    flash(res.ok ? (reason === 'bill' ? 'We will bring your bill shortly' : 'A waiter is on the way') : 'Please try again in a moment')
  }

  const renderOffer = (promotion: NonNullable<PublicMenu['promotions']>[number]) => <article className="mb-offer" key={promotion.id} style={{ '--mb-offer-image': offerImage ? `url("${offerImage}")` : 'none' } as CSSProperties}>
    <span className="mb-offer-eyebrow">Limited offer</span>
    <strong className="mb-offer-discount">{promotion.discountLabel}</strong>
    <h3>{promotion.title}</h3>
    {promotion.description && <p>{promotion.description}</p>}
    <div className="mb-offer-actions">
      {promotion.promoCode && <span className="mb-offer-code">{promotion.promoCode}</span>}
      <button type="button" onClick={() => void copyPromotion(promotion.id, promotion.promoCode, promotion.title, promotion.discountLabel)}>{copiedPromotion === promotion.id ? '✓ Copied' : promotion.promoCode ? 'Copy code' : 'Copy offer'}</button>
    </div>
  </article>

  const chipRail = <nav className={`mb-chips ${categoryStyle === 'CIRCLE' ? 'mb-chips-circle' : ''} ${categoryImages ? '' : 'mb-chips-text'} ${categoryPosition === 'BOTTOM' ? 'mb-chips-dock' : ''}`} aria-label="Menu categories">
    <div className="mb-chip-track" ref={chipTrack}>
      {(query ? filteredCategories : categories).map((category) => {
        const image = category.imageUrl || category.items.find((item) => item.imageUrl)?.imageUrl
        const active = activeCategory === category.id
        return <button type="button" key={category.id} data-chip={category.id} className={`mb-chip ${active ? 'is-active' : ''}`} aria-current={active ? 'true' : undefined} onClick={() => jumpToCategory(category.id)}>
          {categoryImages && <span className="mb-chip-icon">{image ? <img src={image} alt="" loading="lazy" /> : <span aria-hidden="true">{categorySymbol(category.name)}</span>}</span>}
          <span className="mb-chip-label">{category.name}</span>
        </button>
      })}
    </div>
  </nav>

  const sideNav = <nav className={`mb-side ${categoryStyle === 'CIRCLE' ? 'mb-side-circle' : ''} ${categoryImages ? '' : 'mb-side-text'}`} aria-label="Menu categories">
    <div className="mb-side-track" ref={chipTrack}>
      {(query ? filteredCategories : categories).map((category) => {
        const image = category.imageUrl || category.items.find((item) => item.imageUrl)?.imageUrl
        const active = activeCategory === category.id
        return <button type="button" key={category.id} data-chip={category.id} className={`mb-side-item ${active ? 'is-active' : ''}`} aria-current={active ? 'true' : undefined} onClick={() => jumpToCategory(category.id)}>
          {categoryImages && <span className="mb-side-icon">{image ? <img src={image} alt="" loading="lazy" /> : <span aria-hidden="true">{categorySymbol(category.name)}</span>}</span>}
          <span className="mb-side-label">{category.name}</span>
        </button>
      })}
    </div>
  </nav>

  const listClass = `mb-dish-list mb-layout-${dishLayout.toLowerCase()} ${dishLayout === 'GRID' ? `mb-grid-${dishGridColumns}` : ''}`

  const addButton = (item: MenuDish, category: MenuCategory) => {
    if (!table || item.isAvailable === false) return null
    const qty = qtyOf(item.id)
    return <span role="button" tabIndex={0} className={`mbo-add ${qty ? 'has-qty' : ''}`} aria-label={`Add ${item.name}`} onClick={(e) => { e.stopPropagation(); quickAdd(item, category) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); quickAdd(item, category) } }}>
      {qty ? <b>{qty}</b> : <PlusIcon />}
    </span>
  }

  return <main className={`mb mb-theme-${menuTheme.toLowerCase()} mb-text-${(menu.menuFontSize || 'MEDIUM').toLowerCase()} mb-img-${(menu.dishImageSize || 'MEDIUM').toLowerCase()} ${categoryPosition === 'BOTTOM' ? 'mb-has-dock' : ''} ${categoryPosition === 'SIDE' ? 'mb-has-side' : ''} ${categoryPosition === 'BOTTOM' && categoryStyle === 'CIRCLE' ? 'mb-has-tall-dock' : ''} ${table ? 'mbo-ordering' : ''} ${cartCount ? 'mbo-has-cart' : ''}`} style={{ '--mb-accent': menu.accentColor, '--mb-bg-image': menu.menuBackgroundImageEnabled && menu.menuBackgroundUrl ? `url("${menu.menuBackgroundUrl}")` : 'none', '--mb-bg-opacity': menuBackgroundOpacity } as CSSProperties}>
    {menuTheme === 'AURORA' && <div className="mb-aurora" aria-hidden="true"><i /><i /><i /></div>}
    {menuTheme === 'GRAPHIC' && <div className="mb-graphic" aria-hidden="true"><i /><i /><i /></div>}
    <header className={`mb-hero ${heroImage ? 'has-image' : ''}`} ref={heroRef}>
      {heroImage && <img className="mb-hero-image" src={heroImage} alt="" fetchPriority="high" />}
      <div className="mb-hero-shade" aria-hidden="true" />
      <div className="mb-hero-content">
        <div className="mb-hero-top">
          {menu.logoUrl ? <img className="mb-logo" src={menu.logoUrl} alt="" /> : <span className="mb-logo mb-logo-mark" aria-hidden="true">{menu.name.trim().charAt(0).toUpperCase() || '✦'}</span>}
          <span className="mbo-hero-actions">
            {table && <span className="mb-hero-pill mbo-table-pill">🍽 Table {table.name}</span>}
            {promotions.length > 0 && <button type="button" className="mb-hero-pill" onClick={() => setOfferSheet('open')}><span aria-hidden="true">✦</span>{promotions.length} {promotions.length === 1 ? 'offer' : 'offers'}</button>}
          </span>
        </div>
        <span className="mb-kicker">Welcome to</span>
        <h1>{menu.name}</h1>
        {menu.description && <p>{menu.description}</p>}
        {table && <div className="mbo-call">
          <button type="button" onClick={() => void callWaiter('waiter')}><BellIcon /> Call waiter</button>
          <button type="button" onClick={() => void callWaiter('bill')}>🧾 Ask for bill</button>
        </div>}
      </div>
    </header>

    <div className={`mb-sticky ${compactHeader ? 'is-compact' : ''}`} ref={stickyRef}>
      <div className="mb-sticky-brand" aria-hidden={!compactHeader}>
        {menu.logoUrl ? <img src={menu.logoUrl} alt="" /> : <span>{menu.name.trim().charAt(0).toUpperCase() || '✦'}</span>}
        <strong>{menu.name}</strong>
      </div>
      <label className="mb-search">
        <SearchIcon />
        <input type="search" placeholder="Search dishes, categories, tags" aria-label="Search the menu" value={search} onChange={(event) => setSearch(event.target.value)} />
        {search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')}><CloseIcon /></button>}
      </label>
      {categoryPosition === 'TOP' && chipRail}
    </div>

    <div className="mb-body">
      {!query && promotions.length > 0 && <section className="mb-section mb-offers" id="offers" aria-labelledby="mb-offers-title">
        <div className="mb-section-head"><div><span>Just for you</span><h2 id="mb-offers-title">Offers & promotions</h2></div></div>
        <div className="mb-rail">{promotions.map(renderOffer)}</div>
      </section>}

      {!query && featured.length > 0 && <section className={`mb-section mb-featured mb-feat-${(menu.featuredCardStyle || 'CARD').toLowerCase()} mb-feat-${(menu.featuredCardSize || 'MEDIUM').toLowerCase()}`} aria-labelledby="mb-featured-title">
        <div className="mb-section-head"><div><span>Guest favourites</span><h2 id="mb-featured-title">Popular right now</h2></div></div>
        <div className="mb-rail">
          {featured.map(({ item, category }) => <button type="button" className="mb-feature-card" key={`f-${item.id}`} onClick={() => setSelected({ item, category })}>
            <DishImage item={item} category={category} />
            {item.isChefSpecial ? <span className="mb-feature-flag chef" role="img" aria-label="Chef special" title="Chef special"><ChefIcon /></span> : <span className="mb-feature-flag">★ Popular</span>}
            <span className="mb-feature-copy"><strong>{item.name}</strong><span className="mb-price">{priceText(item)}</span></span>
            {addButton(item, category)}
          </button>)}
        </div>
      </section>}

      <section className={`mb-menu ${categoryPosition === 'SIDE' ? 'mb-menu-panel' : ''}`} aria-labelledby="mb-menu-title">
        <div className="mb-menu-head"><span>{query ? 'Search results' : 'Made fresh for you'}</span><h2 id="mb-menu-title">{query ? `${resultCount} ${resultCount === 1 ? 'dish' : 'dishes'} found` : 'Full menu'}</h2></div>
        {filteredCategories.length ? <div className={categoryPosition === 'SIDE' ? 'mb-side-layout' : 'mb-categories'}>{categoryPosition === 'SIDE' && sideNav}<div className="mb-category-stack">{filteredCategories.map((category) => <section className="mb-category" id={`cat-${category.id}`} key={category.id} aria-labelledby={`cat-title-${category.id}`}>
          <div className="mb-category-head">
            <div><h3 id={`cat-title-${category.id}`}>{category.name}</h3>{category.description && <p>{category.description}</p>}</div>
            <span>{category.items.length}</span>
          </div>
          <div className={listClass}>
            {category.items.map((item) => {
              const { discount } = pricing(item)
              return <button type="button" className={`mb-dish ${item.isAvailable === false ? 'is-soldout' : ''}`} key={item.id} onClick={() => setSelected({ item, category })} aria-label={`${item.name}, ${spokenPrice(item)}. View details`}>
                {dishLayout !== 'LIST' && <DishImage item={item} category={category} />}
                <span className="mb-dish-copy">
                  {dishLayout === 'COMPACT' ? <span className="mb-dish-name-row"><strong className="mb-dish-name">{item.name}</strong><FlagIcons item={item} /></span> : <strong className="mb-dish-name">{item.name}</strong>}
                  {dishLayout !== 'COMPACT' && <DishBadges item={item} limit={dishLayout === 'GRID' ? 1 : 3} />}
                  {item.description && dishLayout !== 'GRID' && <span className="mb-dish-desc">{item.description}</span>}
                  <span className={`mb-price ${discount ? 'is-sale' : ''}`}>{priceText(item)}{item.isAvailable === false && <em>Sold out</em>}</span>
                </span>
                {dishLayout === 'LIST' && <DishImage item={item} category={category} />}
                {addButton(item, category)}
              </button>
            })}
          </div>
        </section>)}</div></div> : <div className="mb-empty"><span aria-hidden="true">🔍</span><strong>No dishes match “{search}”</strong><p>Try another dish name, category or tag.</p><button type="button" onClick={() => setSearch('')}>Clear search</button></div>}
      </section>

      <footer className="mb-footer"><strong>{menu.name}</strong><small>Ask our team about allergens or dietary needs.</small></footer>
    </div>

    {categoryPosition === 'BOTTOM' && chipRail}

    {table && cartCount > 0 && !cartOpen && <button type="button" className="mbo-cart-bar" onClick={() => setCartOpen(true)}>
      <span className="mbo-cart-count"><BagIcon /><b>{cartCount}</b></span>
      <span>View order</span>
      <strong>{money(cartTotal)}</strong>
    </button>}

    {toast && <div className="mbo-toast" role="status">{toast}</div>}

    {offerSheet !== 'closed' && <div className={`mb-offer-backdrop ${offerSheet === 'closing' ? 'is-closing' : ''}`} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeOffers() }}>
      <section className={`mb-offer-sheet ${offerSheet === 'closing' ? 'is-closing' : ''}`} ref={offerSheetRef} role="dialog" aria-modal="true" aria-labelledby="mb-offer-sheet-title" onTouchStart={onSheetTouchStart} onTouchMove={onSheetTouchMove} onTouchEnd={onSheetTouchEnd}>
        <span className="mb-offer-sheet-grabber" aria-hidden="true" />
        <div className="mb-offer-sheet-head">
          <span className="mb-offer-sheet-icon" aria-hidden="true">✦</span>
          <div><span>Welcome to {menu.name}</span><h2 id="mb-offer-sheet-title">{promotions.length === 1 ? 'Today’s offer' : `${promotions.length} offers for you`}</h2></div>
          <button type="button" className="mb-offer-sheet-close" aria-label="Close offers" autoFocus onClick={closeOffers}><CloseIcon /></button>
        </div>
        <div className={`mb-offer-sheet-list ${promotions.length > 1 ? 'mb-rail' : ''}`}>{promotions.map(renderOffer)}</div>
        <button type="button" className="mb-offer-sheet-cta" onClick={closeOffers}>Browse the menu</button>
      </section>
    </div>}

    {selected && <DishSheet selected={selected} groups={groupsFor(selected.item)} ordering={!!table} priceText={priceText} money={money} onClose={() => setSelected(null)} onAdd={(qty, mods, note) => { addLine(selected.item, qty, mods, note); setSelected(null) }} />}

    {table && cartOpen && <CartSheet table={table} cart={cart} setCart={setCart} money={money} total={cartTotal} onClose={() => setCartOpen(false)} onPlaced={(token) => { setCart([]); try { localStorage.removeItem(cartKey) } catch { /* ignore */ } router.push(`/order/${token}`) }} />}
  </main>
}
