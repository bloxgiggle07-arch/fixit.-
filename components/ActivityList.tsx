import UserLink from "./UserLink";
import Link from "next/link";
import Icon from "./Icon";
import { formatTime } from "@/lib/time";

export const ACTIVITY_FIELDS = "id, type, detail, created_at, problem_id, profiles(username), problems(title)";

export type Activity = {
  id: number; type: "solved" | "achievement" | "winner" | "milestone"; detail: string; created_at: string;
  problem_id: string | null; profiles: { username: string } | null; problems: { title: string } | null;
};

const icons = { solved: "check", achievement: "star", winner: "trophy", milestone: "spark" };

export default function ActivityList({ items }: { items: Activity[] }) {
  return (
    <ul className="space-y-3">
      {items.map((a) => {
        const who = a.profiles && <UserLink username={a.profiles.username} className="font-bold text-gold hover:underline">@{a.profiles.username}</UserLink>;
        return (
          <li key={a.id} className="card animate-rise flex items-start gap-3 !rounded-2xl !p-4 text-sm">
            <span className="rounded-full border border-brand/40 bg-brand/10 p-2 text-brand"><Icon name={icons[a.type]} /></span>
            <p className="min-w-0 flex-1 break-words">
              {a.type === "solved" && <>{who} solved <Link href={`/problems/${a.problem_id}`} className="font-bold hover:text-brand">{a.problems?.title}</Link> with an accepted answer</>}
              {a.type === "achievement" && <>{who} unlocked <b>{a.detail}</b></>}
              {a.type === "winner" && <>{who} placed <b>{a.detail}</b></>}
              {a.type === "milestone" && <>FIXIT reached <b>{a.detail}</b></>}
              <span className="block text-xs text-muted">{formatTime(a.created_at)}</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
