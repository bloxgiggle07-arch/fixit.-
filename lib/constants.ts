export const CATEGORIES = ["Home", "Tech", "Study", "Money", "Health", "Travel", "Work", "Other"] as const;

export type Problem = {
  id: string;
  title: string;
  description: string;
  category: string;
  solution_count: number;
  created_at: string;
  profiles: { username: string } | null;
};

export const PROBLEM_FIELDS =
  "id, title, description, category, solution_count, created_at, profiles!problems_author_id_fkey(username)";

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(value));
}

/** Only allow redirects to pages on this site. */
export function safePath(value: unknown) {
  const path = typeof value === "string" ? value : "";
  return /^\/(?![\/\\])[\w\-\/]*$/.test(path) ? path : "/problems";
}
