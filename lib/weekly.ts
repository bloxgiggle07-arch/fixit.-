export type Standing = {
  user_id: string; username: string; avatar_path: string | null; is_trusted: boolean;
  points: number; accepted: number; upvoters: number;
};

/** Weeks start on Monday, India time, and last seven days. */
export const weekEnd = (week: string) =>
  new Date(Date.parse(`${week}T00:00:00+05:30`) + 7 * 86_400_000).toISOString();
