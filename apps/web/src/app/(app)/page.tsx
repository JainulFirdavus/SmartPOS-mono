import Link from 'next/link'
import { ArrowRight, Bell, ChefHat, CreditCard, MonitorSmartphone, Printer, QrCode, ScanLine, Smartphone, Store, Zap } from 'lucide-react'
import { MarketingFooter, MarketingNav } from '@/components/marketing'
import { Button } from '@/components/ui'
import { FEATURES } from './home.content'
import { HeroMock } from './components/hero-mock'

export default function Home() {
  return (
    <div className="bg-white">
      <MarketingNav />
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-40 -top-40 size-[620px] rounded-full bg-gradient-to-br from-orange-200/70 via-orange-100/40 to-transparent blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary-deep"><Zap className="size-3.5" /> 30-day free trial · no card needed</span>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
              Run your whole restaurant <span className="text-primary">from one screen.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">POS, QR table ordering, self-ordering kiosk and kitchen display — all web-based, all in sync. Works on the tablets, phones and PCs you already have.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup"><Button size="lg" icon={<ArrowRight className="size-5" />}>Start free trial</Button></Link>
              <Link href="/pricing"><Button size="lg" variant="secondary">See plans</Button></Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              <span>✓ SST & cash rounding</span><span>✓ DuitNow QR</span><span>✓ Thermal printers</span><span>✓ Excel exports</span>
            </div>
          </div>
          <HeroMock />
        </div>
      </section>

      <section id="features" className="bg-[#faf7f2] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-[.16em] text-primary">Everything in one place</div>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Built for busy service</h2>
            <p className="mt-3 text-muted">Every screen talks to every other screen in real time. An order from a table, the kiosk or the counter reaches the kitchen in under a second.</p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-3xl border border-line bg-white p-6 shadow-card transition hover:-translate-y-0.5">
                <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary-deep"><f.icon className="size-6" /></span>
                <h3 className="mt-4 font-display text-lg font-bold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="channels" className="py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
          <div className="order-2 lg:order-1">
            <div className="grid grid-cols-3 gap-3">
              {[{ icon: QrCode, l: 'Guest scans' }, { icon: Bell, l: 'POS chimes' }, { icon: ChefHat, l: 'Kitchen cooks' }, { icon: ScanLine, l: 'Kiosk orders' }, { icon: Printer, l: 'Ticket prints' }, { icon: CreditCard, l: 'Bill is paid' }].map((s, i) => (
                <div key={s.l} className="flex flex-col items-center gap-2 rounded-3xl border border-line bg-white p-5 text-center shadow-card">
                  <span className="grid size-11 place-items-center rounded-2xl bg-primary text-white"><s.icon className="size-5" /></span>
                  <span className="text-xs font-bold text-muted">{i + 1}. {s.l}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <div className="text-xs font-bold uppercase tracking-[.16em] text-primary">Ordering channels</div>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Table, kiosk, counter — one queue</h2>
            <p className="mt-4 text-muted">Print a QR code for every table. Guests open your menu in the browser — no app to install — pick dishes, choose options and send the order. Staff accept it on the POS, the kitchen sees it on the KDS and the guest watches the status live.</p>
            <ul className="mt-6 grid gap-3 text-sm">
              {['Dish photos, options and food labels (spicy, vegetarian, chef special)', 'Call-waiter and ask-for-bill buttons', 'Live order tracking with feedback after the meal', 'Loyalty points with the Connect add-on'].map((t) => <li key={t} className="flex gap-2"><span className="text-primary">●</span>{t}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section id="devices" className="bg-[#1c1917] py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-[.16em] text-orange-400">Use the hardware you have</div>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Any tablet, phone or PC becomes a station</h2>
            <p className="mt-3 text-stone-400">Open the web app, enter the 6-digit pairing code from your restaurant portal, and the screen becomes a POS, kiosk, kitchen display or customer display.</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[{ icon: Store, t: 'POS terminal', d: 'Windows, Mac, Android or iPad in a browser' }, { icon: MonitorSmartphone, t: 'Kiosk & displays', d: 'Full-screen kiosk, KDS and pickup screens' }, { icon: Smartphone, t: 'Mobile POS', d: 'Android phone + Bluetooth thermal printer' }, { icon: Printer, t: 'Printers & drawer', d: '58/80 mm ESC/POS: network, USB or Bluetooth' }].map((d) => (
              <div key={d.t} className="rounded-3xl border border-white/10 bg-white/5 p-6">
                <d.icon className="size-7 text-orange-400" />
                <div className="mt-4 font-display font-bold">{d.t}</div>
                <div className="mt-1 text-sm text-stone-400">{d.d}</div>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/signup"><Button size="lg">Start free trial</Button></Link>
            <Link href="/pair"><Button size="lg" variant="secondary" className="!bg-white/10 !text-white !border-white/20">Pair this device</Button></Link>
          </div>
        </div>
      </section>
      <MarketingFooter />
    </div>
  )
}
