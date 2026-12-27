import { liveStreak } from "@/lib/streak";

export default function Flame({ user }: { user?: { streak: number; streak_day: string | null } | null }) {
  const days = user ? liveStreak(user) : 0;
  if (!days) return null;
  return (
    <span data-streak={days} title={`${days} day Fix Streak`} className="ml-2 inline-flex items-center gap-0.5 whitespace-nowrap align-middle text-sm font-extrabold text-orange-400">
      <span aria-hidden className="flame">🔥</span>{days}<span className="sr-only"> day Fix Streak</span>
    </span>
  );
}
