'use client'

import { useEffect } from 'react'
import { type KioskLayout } from '@rp/shared/features'

/**
 * Scales the whole kiosk (everything is sized in rem) by setting <html>'s font size.
 * Auto-fit sizes it to the screen: a 1080p kiosk gets ~100%, a 10" tablet ~80%, a phone ~60%.
 */
export function useKioskScale(layout: KioskLayout) {
  useEffect(() => {
    const html = document.documentElement
    const apply = () => {
      const fit = layout.autoFit ? Math.min(1.25, Math.max(0.6, Math.min(window.innerWidth, window.innerHeight) / 1000)) : 1
      html.style.fontSize = `${(16 * fit * layout.scale) / 100}px`
    }
    apply()
    window.addEventListener('resize', apply)
    return () => { window.removeEventListener('resize', apply); html.style.removeProperty('font-size') }
  }, [layout.autoFit, layout.scale])
}
