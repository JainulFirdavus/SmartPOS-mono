'use client'

/** Bottom bar on the menu screen: item count, "Review order" and the running total. */
export function CartBar({ count, total, onReview }: { count: number; total: string; onReview: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 border-t border-line bg-surface/95 p-5 backdrop-blur">
      <button onClick={onReview} className="mx-auto flex h-20 w-full max-w-3xl items-center gap-4 rounded-[var(--k-r)] bg-primary px-6 text-on-primary shadow-2xl transition active:scale-[.99]">
        <span className="grid size-12 place-items-center rounded-2xl bg-white/20 text-xl font-extrabold">{count}</span>
        <span className="text-2xl font-bold">Review order</span>
        <span className="ml-auto font-display text-3xl font-extrabold">{total}</span>
      </button>
    </div>
  )
}
