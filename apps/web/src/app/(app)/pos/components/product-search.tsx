'use client'

import { PackagePlus, Search } from 'lucide-react'
import { Button } from '@/components/ui'

/** Search box (name or scanned SKU) and the "Custom" open-price item button. */
export function ProductSearch({ value, onChange, onCustom }: { value: string; onChange: (v: string) => void; onCustom: () => void }) {
  return (
    <div className="flex items-center gap-2 p-3">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Search dishes or scan SKU" className="h-11 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm outline-none focus:border-primary" />
      </div>
      <Button variant="secondary" icon={<PackagePlus className="size-4" />} onClick={onCustom}><span className="hidden sm:inline">Custom</span></Button>
    </div>
  )
}
