import { levelTitle, xpForLevel } from "@/lib/cosmetics";

export default function XpBar({ xp, level }: { xp: number; level: number }) {
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  const max = level >= 100;
  const percent = max ? 100 : Math.max(2, Math.round(((xp - from) / (to - from)) * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-display text-lg font-black text-[var(--second,#e8c36a)]">Level {level} · {levelTitle(level)}</p>
        <p className="shrink-0 text-xs text-muted">{xp} XP</p>
      </div>
      <div role="progressbar" aria-label="Progress to the next level" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}
        className="mt-2 h-3 overflow-hidden rounded-full border border-white/10 bg-black/40">
        <div className="xp-fill h-full rounded-full" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted">{max ? "Maximum level reached" : `${to - xp} XP to level ${level + 1}`}</p>
    </div>
  );
}
