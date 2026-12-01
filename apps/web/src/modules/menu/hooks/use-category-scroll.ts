'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { MenuCategory } from '../types'

type Position = 'TOP' | 'BOTTOM' | 'SIDE'

/**
 * Keeps the category chips in step with scrolling: highlights the category on screen, scrolls its chip into view,
 * shrinks the header once the hero is gone, and jumps to a category when its chip is tapped.
 */
export function useCategoryScroll(categories: MenuCategory[], position: Position) {
  const [active, setActive] = useState<string | null>(null)
  const [compactHeader, setCompactHeader] = useState(false)
  const heroRef = useRef<HTMLElement>(null)
  const stickyRef = useRef<HTMLDivElement>(null)
  const chipTrack = useRef<HTMLDivElement>(null)
  // While a jump scrolls smoothly, don't let the scroll handler pick another category.
  const scrollLock = useRef(0)
  const stickyOffset = useCallback(() => stickyRef.current?.offsetHeight || 0, [])

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      setCompactHeader((heroRef.current?.getBoundingClientRect().bottom ?? 0) < 40)
      if (Date.now() < scrollLock.current) return
      const line = stickyOffset() + 24
      let current: string | null = null
      for (const category of categories) {
        const section = document.getElementById(`cat-${category.id}`)
        if (section && section.getBoundingClientRect().top <= line) current = category.id
      }
      setActive(current ?? categories[0]?.id ?? null)
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (frame) cancelAnimationFrame(frame) }
  }, [categories, stickyOffset])

  // Centre the active chip in its rail (vertical rail for the side layout).
  useEffect(() => {
    const track = chipTrack.current
    const chip = active ? track?.querySelector<HTMLElement>(`[data-chip="${active}"]`) : null
    if (!track || !chip) return
    if (position === 'SIDE') track.scrollTo({ top: Math.max(0, chip.offsetTop - (track.clientHeight - chip.offsetHeight) / 2), behavior: 'smooth' })
    else track.scrollTo({ left: Math.max(0, chip.offsetLeft - (track.clientWidth - chip.offsetWidth) / 2), behavior: 'smooth' })
  }, [active, position])

  // The side layout needs the sticky bar's height to place the category column under it.
  useEffect(() => {
    const sticky = stickyRef.current
    const main = sticky?.closest<HTMLElement>('.mb')
    if (position !== 'SIDE' || !sticky || !main) return
    const sync = () => main.style.setProperty('--mb-sticky-h', `${sticky.offsetHeight}px`)
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(sticky)
    return () => observer.disconnect()
  }, [position])

  const jumpTo = (id: string) => {
    const section = document.getElementById(`cat-${id}`)
    if (!section) return
    setActive(id)
    scrollLock.current = Date.now() + 800
    window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY - (stickyOffset() + 12), behavior: 'smooth' })
  }

  return { active, compactHeader, heroRef, stickyRef, chipTrack, jumpTo }
}
