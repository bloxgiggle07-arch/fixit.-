const day = (time: number) => new Date(time).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/* A streak stays alive until a whole day (India time) passes without helping. */
export const liveStreak = (p: { streak: number; streak_day: string | null }) =>
  p.streak_day && p.streak_day >= day(Date.now() - 86_400_000) ? p.streak : 0;

export const helpedToday = (p: { streak_day: string | null }) => p.streak_day === day(Date.now());

export const chestsLeft = (p: { xp: number; best_streak: number; chests_opened: number }) =>
  Math.max(0, Math.floor(p.xp / 100) + Math.floor(p.best_streak / 7) - p.chests_opened);
