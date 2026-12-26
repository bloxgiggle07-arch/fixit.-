import Link from "next/link";
import Avatar from "@/components/Avatar";
import TrustedBadge from "@/components/TrustedBadge";
import OwnerBadge from "@/components/OwnerBadge";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Leaderboard" };

export default async function LeaderboardPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("id, username, reputation, is_owner, is_trusted, avatar_path, frame, level")
    .gt("reputation", 0).order("reputation", { ascending: false }).order("created_at").limit(50);

  return (
    <div className="wrap !max-w-2xl py-12">
      <h1 className="text-3xl font-black">Leaderboard</h1>
      <p className="mt-2 text-muted">The 50 members with the most reputation.</p>
      <Link href="/weekly" className="btn-ghost mt-4 !py-2">This week's competition →</Link>
      {error ? (
        <p className="card mt-8 text-red-400">Could not load the leaderboard. Please try again.</p>
      ) : !data.length ? (
        <p className="card mt-8 text-muted">No points earned yet.</p>
      ) : (
        <ol className="card animate-rise mt-8 divide-y divide-line !py-2">
          {data.map((u, i) => (
            <li key={u.id} className="flex items-center gap-4 py-4">
              <span className="w-8 text-center font-black text-muted">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
              <Avatar name={u.username} path={u.avatar_path} frame={u.frame} className="size-10" />
              <Link href={`/u/${u.username}`} className="min-w-0 flex-1 truncate hover:text-brand">@{u.username}<OwnerBadge show={u.is_owner} /><TrustedBadge show={u.is_trusted} compact /></Link>
              <b className="text-gold">{u.reputation} pts</b>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
