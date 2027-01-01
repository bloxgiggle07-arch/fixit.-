import Empty from "@/components/Empty";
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
    <div className="wrap !max-w-2xl py-8 sm:py-12">
      <h1 className="page-title">Leaderboard</h1>
      <p className="mt-2 text-muted">The 50 members with the most reputation.</p>
      <Link href="/weekly" className="btn-ghost mt-4 !py-2">This week's competition</Link>
      {error ? (
        <p className="card mt-8 text-red-400">Could not load the leaderboard. Please try again.</p>
      ) : !data.length ? (
        <Empty kind="trophy" className="mt-8">No points earned yet.</Empty>
      ) : (
        <ol className="mt-8 grid grid-cols-3 items-end gap-2 sm:gap-3">
          {data.map((u, i) => i < 3 ? (
            <li key={u.id} className={`min-w-0 ${["order-2", "order-1", "order-3"][i]}`}>
              <Link href={`/u/${u.username}`} className={`card card-hover animate-rise flex flex-col items-center !px-2 text-center ${i === 0 ? "!border-gold/60 !pb-6 !pt-8 shadow-[0_0_44px_-14px_rgba(201,166,70,0.7)]" : "!py-5"}`}>
                <span className={`font-display mb-3 text-sm font-bold ${i === 0 ? "text-gold" : "text-muted"}`}>#{i + 1}</span>
                <Avatar name={u.username} path={u.avatar_path} frame={u.frame} className={i === 0 ? "size-16 text-2xl sm:size-20" : "size-12 text-lg sm:size-16"} />
                <span className="mt-3 w-full truncate text-xs font-bold sm:text-sm">@{u.username}</span>
                <span className="flex min-h-6 flex-wrap justify-center"><OwnerBadge show={u.is_owner} /><TrustedBadge show={u.is_trusted} compact /></span>
                <b className="font-display mt-1 text-sm text-gold sm:text-lg">{u.reputation} pts</b>
              </Link>
            </li>
          ) : (
            <li key={u.id} className="order-4 col-span-3 min-w-0">
              <Link href={`/u/${u.username}`} className="card card-hover flex items-center gap-3 !rounded-2xl !px-4 !py-3">
                <span className="font-display w-7 shrink-0 text-center font-bold text-muted">{i + 1}</span>
                <Avatar name={u.username} path={u.avatar_path} frame={u.frame} className="size-10" />
                <span className="min-w-0 flex-1 truncate font-semibold">@{u.username}<OwnerBadge show={u.is_owner} /><TrustedBadge show={u.is_trusted} compact /></span>
                <b className="shrink-0 text-sm text-gold">{u.reputation} pts</b>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
