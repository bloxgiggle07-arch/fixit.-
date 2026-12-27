import { redirect } from "next/navigation";
import Chest from "@/components/Chest";
import CollectibleCard from "@/components/CollectibleCard";
import { createClient, getUserId } from "@/lib/supabase/server";
import { COLLECTIBLE_FIELDS, type Collectible } from "@/lib/cosmetics";
import { chestsLeft, helpedToday, liveStreak } from "@/lib/streak";

export const metadata = { title: "Mystery chest" };

export default async function ChestPage() {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/chest");
  const supabase = await createClient();
  const [me, items, owned] = await Promise.all([
    supabase.from("profiles").select("username, avatar_path, xp, streak, streak_day, best_streak, chests_opened").eq("id", userId).single(),
    supabase.from("collectibles").select(COLLECTIBLE_FIELDS).eq("rule", "chest").order("sort"),
    supabase.from("user_collectibles").select("item_id, unlocked_at").eq("user_id", userId),
  ]);
  if (me.error || items.error) throw new Error("Could not load your chests.");
  const p = me.data;
  const unlocked = new Map((owned.data ?? []).map((o) => [o.item_id as string, o.unlocked_at as string]));
  const prizes = items.data as Collectible[];
  const streak = liveStreak(p);

  return (
    <div className="wrap !max-w-2xl py-8">
      <h1 className="text-3xl font-black">Mystery chest</h1>
      <Chest left={chestsLeft(p)} complete={prizes.every((i) => unlocked.has(i.id))} username={p.username} avatar={p.avatar_path} />
      <p className="mt-3 text-sm text-muted">
        Next chest in {100 - (p.xp % 100)} XP. A best streak of every 7 days gives a bonus chest. Chests are free, and rarer items drop less often.
      </p>

      <div className="card mt-6 !p-4">
        <p className="font-display text-xl font-black text-orange-400">🔥 {streak} day Fix Streak</p>
        <p className="mt-1 text-sm text-muted">
          {helpedToday(p) ? "Done for today. Come back tomorrow to grow it." : "Answer someone else's problem today to " + (streak ? "keep it alive." : "start one.")}
          {" "}Best: {p.best_streak}.
        </p>
      </div>

      <h2 className="mt-8 text-lg font-bold">What&apos;s inside</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {prizes.map((i) => <CollectibleCard key={i.id} item={i} unlockedAt={unlocked.get(i.id)} name={p.username} avatar={p.avatar_path} />)}
      </div>
    </div>
  );
}
