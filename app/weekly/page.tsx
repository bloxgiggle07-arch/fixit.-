import Empty from "@/components/Empty";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import Countdown from "@/components/Countdown";
import Icon from "@/components/Icon";
import TrustedBadge from "@/components/TrustedBadge";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/constants";
import { weekEnd, type Standing } from "@/lib/weekly";

export const metadata = { title: "Weekly competition" };

type Winner = { week_start: string; rank: number; points: number; profiles: { username: string; avatar_path: string | null } | null };

export default async function WeeklyPage() {
  const supabase = await createClient();
  await supabase.rpc("finalize_weeks"); // closes last week if nobody has yet
  const { data: week } = await supabase.rpc("current_week");
  const [info, standings, past] = await Promise.all([
    supabase.from("competition_weeks").select("title, prize").eq("week_start", week).maybeSingle(),
    supabase.rpc("weekly_standings", { week }),
    supabase.from("competition_winners").select("week_start, rank, points, profiles(username, avatar_path)")
      .eq("voided", false).order("week_start", { ascending: false }).order("rank").limit(36),
  ]);
  if (!week || standings.error || past.error) throw new Error("Could not load the competition.");
  const rows = standings.data as Standing[];
  const weeks = new Map<string, Winner[]>();
  for (const w of past.data as unknown as Winner[]) weeks.set(w.week_start, [...(weeks.get(w.week_start) ?? []), w]);
  const latest = [...weeks][0];

  return (
    <div className="wrap !max-w-2xl py-8">
      <div className="card animate-rise !border-gold/50 !py-8 text-center shadow-[0_0_50px_-16px_rgba(201,166,70,0.7)]">
        <Icon name="trophy" className="size-12 text-gold drop-shadow-[0_0_14px_rgba(232,195,106,0.8)]" />
        <h1 className="mt-2 page-title">{info.data?.title ?? "Weekly Helper Challenge"}</h1>
        <p className="mt-2 text-sm text-muted">Reward: {info.data?.prize ?? "Weekly Champion badge"}</p>
        <Countdown end={weekEnd(week)} />
      </div>

      {latest && (
        <div className="card mt-4 !p-4 text-center">
          <p className="text-sm font-bold text-gold">Latest winners · week of {formatDate(latest[0])}</p>
          <p className="mt-2 flex flex-wrap justify-center gap-2">
            {latest[1].map((w) => (
              <Link key={w.rank} href={`/u/${w.profiles?.username}`} className="chip">{["🥇", "🥈", "🥉"][w.rank - 1]} @{w.profiles?.username}</Link>
            ))}
          </p>
        </div>
      )}

      <h2 className="section-title mt-10">Top helpers this week</h2>
      {rows.length === 0 ? (
        <Empty kind="trophy" className="mt-4">No points yet this week. Answer a problem and get there first.</Empty>
      ) : (
        <ol className="card mt-4 divide-y divide-line !py-2">
          {rows.slice(0, 20).map((r, i) => (
            <li key={r.user_id} className="flex items-center gap-3 py-3">
              <span className="w-8 shrink-0 text-center font-black text-muted">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
              <Avatar name={r.username} path={r.avatar_path} className="size-10" />
              <span className="min-w-0 flex-1">
                <Link href={`/u/${r.username}`} className="block truncate hover:text-brand">@{r.username}<TrustedBadge show={r.is_trusted} compact /></Link>
                <span className="text-xs text-muted">{r.accepted} accepted · {r.upvoters} supporters</span>
              </span>
              <b className="shrink-0 text-gold">{r.points} pts</b>
            </li>
          ))}
        </ol>
      )}

      <div className="card mt-6 text-sm text-muted">
        <h2 className="text-lg font-bold">How scoring works</h2>
        <ul className="mt-2 list-inside list-disc space-y-1">
          <li>5 points for each different person who accepts your answer this week.</li>
          <li>1 point for each different person who upvotes you this week. Extra votes from the same person don&apos;t add more.</li>
          <li>Your own votes, accounts less than a day old and suspended accounts don&apos;t count.</li>
          <li>Weeks run Monday to Sunday, India time. The top three get a permanent profile reward.</li>
        </ul>
      </div>

      <h2 className="section-title mt-10">Past results</h2>
      {weeks.size === 0 && <Empty kind="trophy" className="mt-3">The first winners appear when this week ends.</Empty>}
      {[...weeks].map(([start, winners]) => (
        <div key={start} className="card mt-4 !p-4">
          <p className="font-bold">Week of {formatDate(start)}</p>
          {winners.map((w) => (
            <p key={w.rank} className="mt-2 flex items-center gap-2 text-sm">
              <span>{["🥇", "🥈", "🥉"][w.rank - 1]}</span>
              <Avatar name={w.profiles?.username} path={w.profiles?.avatar_path} className="size-6 text-xs" />
              <Link href={`/u/${w.profiles?.username}`} className="hover:text-brand">@{w.profiles?.username}</Link>
              <span className="ml-auto text-gold">{w.points} pts</span>
            </p>
          ))}
        </div>
      ))}
    </div>
  );
}
