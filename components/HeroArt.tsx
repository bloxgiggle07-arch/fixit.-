/** A drawing of how FIXIT works: a problem arrives, someone answers, it turns gold. Pure CSS, no real data. */
export default function HeroArt() {
  return (
    <div role="img" aria-label="A problem gets an answer and turns from green to gold as it is solved" className="fx mx-auto w-full max-w-sm select-none text-left">
      <div className="fx-card card relative !p-5">
        <span className="fx-seam" />
        <div className="flex items-center justify-between">
          <span className="flex size-9 items-center justify-center rounded-full bg-brand/15 text-lg font-bold text-brand">?</span>
          <span className="relative h-7 w-28 text-xs font-bold">
            <span className="fx-open chip absolute right-0">Needs a fix</span>
            <span className="fx-done chip-gold absolute right-0">✓ Solved</span>
          </span>
        </div>
        <div className="mt-4 h-3 w-4/5 rounded-full bg-fg/80" />
        <div className="mt-3 h-2 w-full rounded-full bg-fg/15" />
        <div className="mt-2 h-2 w-2/3 rounded-full bg-fg/15" />
      </div>
      <div className="fx-answer card ml-8 mt-3 flex items-center gap-3 !rounded-2xl !p-4">
        <span className="size-9 shrink-0 rounded-full bg-gradient-to-br from-brand to-emerald" />
        <span className="flex-1 space-y-2">
          <span className="block h-2 w-full rounded-full bg-fg/40" />
          <span className="block h-2 w-3/5 rounded-full bg-fg/20" />
        </span>
        <span className="fx-tick flex size-9 shrink-0 items-center justify-center rounded-full bg-gold font-black text-ink">✓</span>
      </div>
    </div>
  );
}
