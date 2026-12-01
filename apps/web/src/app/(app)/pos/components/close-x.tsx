'use client'

import { X } from 'lucide-react'

export function CloseX({ onClick }: { onClick: () => void }) {
  return <button onClick={onClick} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2"><X className="size-4" /></button>
}
