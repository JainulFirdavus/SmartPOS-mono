'use client'


export type S = Record<string, any>

export type Tab = 'business' | 'appearance' | 'tax' | 'printer' | 'pos' | 'kds' | 'kiosk' | 'channels' | 'email'

/** Classic POS colour presets (from the original POS app's seller themes). */
export const POS_PRESETS: [string, string, string][] = [['service', '#0f1115', '#f97316'], ['midnight', '#0b1020', '#6366f1'], ['forest', '#08130f', '#10b981'], ['ember', '#160c0a', '#ef4444'], ['pearl', '#f4f4f5', '#f97316'], ['sky', '#eff6ff', '#0284c7'], ['sunrise', '#fffbeb', '#f59e0b']]

/** What every settings tab gets: the settings being edited and setters for a key or a nested key. */
export type SettingsTabProps = { s: S; set: (key: string, value: unknown) => void; setIn: (key: string, sub: string, value: unknown) => void }
