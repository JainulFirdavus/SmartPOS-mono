'use client'

import type { ReactNode } from 'react'
import type { MenuItem } from '../types'

export const ChefIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 19h12v-2.2a4.5 4.5 0 0 0 1.4-8.77A5.5 5.5 0 0 0 9 6.1 4.6 4.6 0 0 0 5.5 14.8V19Zm2-2v-3.4l-.8-.25A2.6 2.6 0 0 1 8 8.3l1.12.35.3-1.14a3.5 3.5 0 0 1 6.85.36l.12 1.13 1.1-.27a2.5 2.5 0 0 1 .64 4.95l-.77.1V17H8Zm-1 4h10v1H7z" /></svg>

export const SearchIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 4 11.6l4.2 4.2 1.4-1.4-4.2-4.2A6.5 6.5 0 0 0 10.5 4Zm0 2a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z" /></svg>

export const CloseIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.4 5 5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6 10.6 12 5 6.4Z" /></svg>

export const StarIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z" /></svg>

export const ChiliIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.9 7.4c-2.2-.8-4.3.4-5.3 2.7-1.3 2.9-3.4 5.4-7.3 7.1-.8.3-.7 1.5.2 1.7 6.2 1.5 12.2-1.4 13.9-6.6.7-2.1.1-4-1.5-4.9Z" /><path d="M14.3 7.6c1-1.3 2.6-1.8 4.2-1.2.9.3 1.5 1 1.8 1.8l-1.5.3c-.2-.4-.5-.7-.9-.8-1-.4-2-.1-2.6.7Z" /><path d="M18 6.4c0-1.6.8-3 2.2-3.8l.8 1.3c-.9.5-1.4 1.4-1.4 2.5Z" /></svg>

export const LeafIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4C11 4 5.5 8.5 5.5 15.5c0 1.1.2 2 .5 2.8L4 20.3 5.4 21.7l2-2c.9.4 1.9.6 3 .6C17 20.3 20 13.5 20 4Zm-9.6 12.6-1.2-1.2c2.6-3 5.3-5 8.4-6.6-2.6 2-5 4.5-7.2 7.8Z" /></svg>

export const PlusIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z" /></svg>

export const MinusIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11h14v2H5z" /></svg>

export const BagIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7V6a5 5 0 0 1 10 0v1h3l-1 14H5L4 7h3Zm2 0h6V6a3 3 0 0 0-6 0v1Z" /></svg>

export const BellIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5.5-6.84V3h-3v1.16A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z" /></svg>

export function FlagIcons({ item }: { item: MenuItem }) {
  const flags: { key: string; label: string; icon: ReactNode }[] = []
  if (item.isChefSpecial) flags.push({ key: 'chef', label: 'Chef special', icon: <ChefIcon /> })
  if (item.isPopular) flags.push({ key: 'popular', label: 'Popular', icon: <StarIcon /> })
  if (item.isSpicy) flags.push({ key: 'spicy', label: 'Spicy', icon: <ChiliIcon /> })
  if (item.isVegetarian) flags.push({ key: 'veg', label: 'Vegetarian', icon: <LeafIcon /> })
  if (!flags.length) return null
  return <span className="mb-flag-icons">{flags.map((flag) => <span key={flag.key} className={`mb-flag-icon ${flag.key}`} role="img" aria-label={flag.label} title={flag.label}>{flag.icon}</span>)}</span>
}
