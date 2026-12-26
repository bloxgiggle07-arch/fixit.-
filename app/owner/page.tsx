import Link from "next/link";
import ActivityList, { ACTIVITY_FIELDS, type Activity } from "@/components/ActivityList";
import OwnerShell from "@/components/OwnerShell";
import { requireOwner } from "@/lib/owner";

export const metadata = { title: "Owner dashboard" };

export default async function OwnerPage() {
  const supabase = await requireOwner();
  const head = { count: "exact" as const, head: true };
  const [users, problems, solutions, trusted, suspended, problemReports, memberReports, activity] = await Promise.all([
    supabase.from("profiles").select("id", head),
    supabase.from("problems").select("id", head),
    supabase.from("solutions").select("id", head),
    supabase.from("profiles").select("id", head).eq("is_trusted", true),
    supabase.from("suspensions").select("user_id", head),
    supabase.from("reports").select("problem_id", head),
    supabase.from("user_reports").select("id", head).is("resolved_at", null),
    supabase.from("activity").select(ACTIVITY_FIELDS).order("id", { ascending: false }).limit(5),
  ]);
  const stats = [
    ["Members", users.count, "/owner/users"], ["Problems", problems.count, "/problems"], ["Solutions", solutions.count, "/problems"],
    ["Trusted Helpers", trusted.count, "/helpers"], ["Suspended", suspended.count, "/owner/users?show=suspended"],
    ["Open reports", (problemReports.count ?? 0) + (memberReports.count ?? 0), "/owner/reports"],
  ] as const;

  return (
    <OwnerShell title="Overview">
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map(([label, value, href]) => (
          <Link key={label} href={href} className="card card-hover !p-4 text-center">
            <b className="font-display block text-3xl text-gold">{value ?? "–"}</b>
            <span className="text-xs text-muted">{label}</span>
          </Link>
        ))}
      </div>
      <div className="mt-10 flex items-center justify-between">
        <h2 className="text-xl font-bold">Recent activity</h2>
        <Link href="/activity" className="text-sm text-brand">See all</Link>
      </div>
      <div className="mt-4">
        {activity.data?.length ? <ActivityList items={activity.data as unknown as Activity[]} /> : <p className="card text-muted">Nothing yet.</p>}
      </div>
    </OwnerShell>
  );
}
