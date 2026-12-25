import ActionButton from "@/components/ActionButton";
import OwnerShell from "@/components/OwnerShell";
import WeekForm from "@/components/WeekForm";
import { setExcluded, voidWinner } from "@/app/actions/owner";
import { requireOwner } from "@/lib/owner";
import { formatDate } from "@/lib/constants";
import type { Standing } from "@/lib/weekly";

export const metadata = { title: "Manage competitions" };

type Named = { user_id: string; profiles: { username: string } | null };

export default async function ManageCompetitionsPage() {
  const supabase = await requireOwner();
  await supabase.rpc("finalize_weeks");
  const { data: week } = await supabase.rpc("current_week");
  const [info, standings, excluded, winners] = await Promise.all([
    supabase.from("competition_weeks").select("title, prize").eq("week_start", week).maybeSingle(),
    supabase.rpc("weekly_standings", { week }),
    supabase.from("competition_exclusions").select("user_id, profiles(username)").eq("week_start", week),
    supabase.from("competition_winners").select("week_start, user_id, rank, voided, profiles(username)")
      .order("week_start", { ascending: false }).order("rank").limit(30),
  ]);
  if (standings.error || excluded.error || winners.error) throw new Error("Could not load competitions.");

  return (
    <OwnerShell title="Competitions">
      <p className="mt-2 text-sm text-muted">Week of {formatDate(week)}. Weeks open and close automatically.</p>
      <WeekForm title={info.data?.title ?? ""} prize={info.data?.prize ?? ""} />

      <h2 className="mt-10 text-lg font-bold">This week&apos;s standings</h2>
      {(standings.data as Standing[]).length === 0 && <p className="mt-3 text-muted">No points yet.</p>}
      {(standings.data as Standing[]).slice(0, 20).map((s) => (
        <div key={s.user_id} className="card mt-3 flex flex-wrap items-center justify-between gap-2 !p-4">
          <p>@{s.username} <span className="text-sm text-muted">· {s.points} pts · {s.accepted} accepted · {s.upvoters} supporters</span></p>
          <ActionButton action={setExcluded.bind(null, s.user_id, true)} confirmText={`Remove @${s.username} from this week?`}>Disqualify</ActionButton>
        </div>
      ))}
      {(excluded.data as unknown as Named[]).map((e) => (
        <div key={e.user_id} className="card mt-3 flex flex-wrap items-center justify-between gap-2 !p-4">
          <p className="text-muted">@{e.profiles?.username} is disqualified this week</p>
          <ActionButton action={setExcluded.bind(null, e.user_id, false)}>Allow again</ActionButton>
        </div>
      ))}

      <h2 className="mt-10 text-lg font-bold">Past rewards</h2>
      {winners.data.length === 0 && <p className="mt-3 text-muted">No finished weeks yet.</p>}
      {(winners.data as unknown as (Named & { week_start: string; rank: number; voided: boolean })[]).map((w) => (
        <div key={w.week_start + w.user_id} className="card mt-3 flex flex-wrap items-center justify-between gap-2 !p-4">
          <p className={w.voided ? "text-muted line-through" : ""}>#{w.rank} @{w.profiles?.username} <span className="text-sm text-muted">· {formatDate(w.week_start)}</span></p>
          <ActionButton action={voidWinner.bind(null, w.week_start, w.user_id, !w.voided)} confirmText={w.voided ? undefined : "Cancel this reward?"}>
            {w.voided ? "Restore reward" : "Cancel reward"}
          </ActionButton>
        </div>
      ))}
    </OwnerShell>
  );
}
