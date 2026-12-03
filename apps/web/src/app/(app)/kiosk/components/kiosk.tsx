'use client'

import type { CSSProperties } from 'react'
import { ThemeRoot } from '@/components/theme'
import { Spinner } from '@/components/ui'
import { cx } from '@/lib/format'
import { KIOSK_FONTS, kioskFontVars } from '../fonts'
import { RADIUS } from '../kiosk.constants'
import { AttractScreen } from '../screens/attract-screen'
import { DoneScreen } from '../screens/done-screen'
import { MenuScreen } from '../screens/menu-screen'
import { ReviewScreen } from '../screens/review-screen'
import { useKiosk } from '../use-kiosk'
import { useKioskScale } from '../use-kiosk-scale'
import { KioskItem } from './kiosk-item'
import { LineNoteModal } from './line-note-modal'
import { OfferModal } from './offer-modal'

/** Self-ordering kiosk: welcome → menu → review → order number, styled from Settings → Kiosk screen. */
export function Kiosk({ token }: { token: string }) {
  const k = useKiosk(token)
  const { menu, settings, layout } = k
  useKioskScale(layout)

  if (!menu || !settings) return <ThemeRoot theme="kiosk">{k.error ? <div className="grid min-h-dvh place-items-center p-8 text-center text-lg">{k.error}</div> : <Spinner className="min-h-dvh" />}</ThemeRoot>
  const r = menu.restaurant
  const font = KIOSK_FONTS[layout.font]
  const style = {
    '--k-r': RADIUS[layout.corners][0], '--k-r2': RADIUS[layout.corners][1],
    ...(font.ui && { '--font-ui': font.ui }),
    ...(font.heading && { '--font-heading': font.heading }),
    fontFamily: 'var(--font-ui), ui-sans-serif, system-ui, sans-serif',
  } as CSSProperties

  return (
    <ThemeRoot theme="kiosk" appearance={{ style: layout.theme.style, mode: layout.theme.mode, accent: layout.theme.accent || r.accentColor }} glass={!!settings.appearance?.glassPopups} className="no-select h-dvh overflow-hidden">
      <div className={cx(kioskFontVars, 'h-full')} style={style}>
        {k.step === 'attract' && <AttractScreen restaurant={r} layout={layout} promos={k.promos} slide={k.slide} dineIn={!!settings.kioskDineIn} onStart={k.start} />}
        {k.step === 'menu' && <MenuScreen k={k} menu={menu} />}
        {k.step === 'review' && <ReviewScreen k={k} />}
        {k.step === 'done' && k.done && <DoneScreen order={k.done} name={k.name} money={k.money} onNewOrder={k.reset} />}

        {k.offer && <OfferModal offer={k.offer} onClose={() => k.setOffer(null)} />}
        {k.item && <KioskItem item={k.item} groups={menu.modifierGroups.filter((g) => k.item!.modifierGroupIds.includes(g.id))} quickNotes={k.quickNotes} money={k.money} variant={layout.popup} showImage={layout.popupImage} onClose={() => k.setItem(null)} onAdd={k.add} />}
        {k.editNote && <LineNoteModal line={k.editNote} quickNotes={k.quickNotes} onSave={k.setLineNote} onClose={() => k.setEditNote(null)} />}
      </div>
    </ThemeRoot>
  )
}
