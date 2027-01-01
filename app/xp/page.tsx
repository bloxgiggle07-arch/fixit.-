import Empty from "@/components/Empty";
import Link from "next/link";
import { redirect } from "next/navigation";
import XpBar from "@/components/XpBar";
import { createClient, getUserId } from "@/lib/supabase/server";
import { LEVEL_TITLES, xpForLevel } from "@/lib/cosmetics";
import { formatTime } from "@/lib/time";

export const metadata = { title: "XP and levels" };

export default async function XpPage() {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/xp");
  const supabase = await createClient();
  const [me, events, rewards] = await Promise.all([
    supabase.from("profiles").select("xp, level").eq("id", userId).single(),
    supabase.from("xp_events").select("id, amount, reason, created_at").eq("user_id", userId).order("id", { ascending: false }).limit(50),
    supabase.from("collectibles").select("name, level, kind").eq("rule", "level").gt("level", 1).order("level"),
  ]);
  if (me.error || events.error) throw new Error("Could not load your XP.");

  return (
    <div className="wrap !max-w-2xl py-8">
      <h1 className="page-title">XP and levels</h1>
      <div className="card mt-5"><XpBar xp={me.data.xp} level={me.data.level} /></div>

      <Link href="/chest" className="btn-primary mt-4 w-full">🎁 Mystery chest and Fix Streak</Link>

      <h2 className="mt-8 text-lg font-bold">How to earn XP</h2>
      <ul className="card mt-3 space-y-1 text-sm">
        <li>+40 when someone else accepts your answer</li>
        <li>+10 for posting a problem (up to 3 a day)</li>
        <li>+5 for answering someone else&apos;s problem (once per problem, up to 10 a day)</li>
        <li>+5 for each person&apos;s upvote on an answer (up to 10 a day)</li>
        <li>+100, +60 or +40 for finishing top three in a week</li>
        <li className="pt-2 text-muted">Votes and accepts from accounts under a day old don&apos;t count. If content or a vote is removed, its XP goes too.</li>
      </ul>

      <h2 className="mt-8 text-lg font-bold">Level titles and rewards</h2>
      <ul className="card mt-3 divide-y divide-line !py-2 text-sm">
        {LEVEL_TITLES.map(([level, title]) => (
          <li key={level} className={`flex justify-between gap-3 py-2 ${me.data.level >= level ? "" : "opacity-55"}`}>
            <span><b>Level {level}</b> · {title}
              <span className="block text-xs text-gold">{rewards.data?.filter((r) => r.level === level).map((r) => `${r.name} ${r.kind}`).join(", ")}</span></span>
            <span className="shrink-0 text-muted">{xpForLevel(level)} XP</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-8 text-lg font-bold">History</h2>
      {events.data.length === 0 && <Empty kind="trophy" className="mt-3">No XP yet. Post a problem or answer one.</Empty>}
      <ul className="mt-3 space-y-2">
        {events.data.map((e) => (
          <li key={e.id} className="card flex items-center justify-between gap-3 !p-3 text-sm">
            <span>{e.reason}<span className="block text-xs text-muted">{formatTime(e.created_at)}</span></span>
            <b className="text-brand">+{e.amount}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
