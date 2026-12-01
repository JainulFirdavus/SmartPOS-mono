import { Bell } from 'lucide-react'

export function HeroMock() {
  const tiles = [['🍛', 'Nasi Kandar', '12.50'], ['🫓', 'Roti Canai', '1.80'], ['🍜', 'Mee Goreng', '8.50'], ['🧋', 'Teh Tarik', '2.80'], ['🍳', 'Nasi Goreng', '7.50'], ['🧃', 'Jus Tembikai', '5.00']]
  return (
    <div className="relative">
      <div className="rounded-[28px] border border-stone-800 bg-[#0f1115] p-3 shadow-[0_40px_80px_-30px_#0007]">
        <div className="flex gap-3">
          <div className="grid flex-1 grid-cols-3 gap-2">
            {tiles.map(([e, n, p]) => (
              <div key={n} className="rounded-2xl bg-[#171a21] p-3">
                <div className="text-2xl">{e}</div>
                <div className="mt-2 truncate text-xs font-bold text-white">{n}</div>
                <div className="text-xs text-orange-400">RM {p}</div>
              </div>
            ))}
          </div>
          <div className="hidden w-40 flex-col rounded-2xl bg-[#171a21] p-3 sm:flex">
            <div className="text-xs font-bold text-white">Table T4</div>
            <div className="mt-2 space-y-1.5 text-[11px] text-stone-400"><div className="flex justify-between"><span>2× Nasi Kandar</span><span>25.00</span></div><div className="flex justify-between"><span>2× Teh Tarik</span><span>5.60</span></div></div>
            <div className="mt-auto rounded-xl bg-orange-500 py-2 text-center text-xs font-bold text-white">Pay RM 32.45</div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-8 -left-4 w-44 rotate-[-4deg] rounded-[26px] border-4 border-stone-900 bg-white p-3 shadow-2xl sm:-left-10 sm:w-52">
        <div className="text-[10px] font-bold uppercase tracking-widest text-orange-500">Table T4</div>
        <div className="mt-1 font-display text-sm font-extrabold">Order #Q012</div>
        <div className="mt-2 rounded-xl bg-orange-50 px-2 py-1.5 text-[11px] font-bold text-orange-700">🍳 Your food is being prepared</div>
        <div className="mt-2 grid grid-cols-4 gap-1">{['📨', '✓', '🍳', '🔔'].map((i, n) => <span key={i} className={`grid h-7 place-items-center rounded-full text-xs ${n < 3 ? 'bg-orange-500 text-white' : 'bg-stone-100'}`}>{i}</span>)}</div>
      </div>
      <div className="absolute -right-2 -top-6 rounded-2xl bg-white px-4 py-3 shadow-xl sm:-right-6">
        <div className="flex items-center gap-2 text-sm font-bold"><span className="grid size-8 place-items-center rounded-xl bg-green-100 text-green-600"><Bell className="size-4" /></span>New QR order · T7</div>
      </div>
    </div>
  )
}
