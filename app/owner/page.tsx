import Empty from "@/components/Empty";
import Link from "next/link";
import ActivityList, { ACTIVITY_FIELDS, type Activity } from "@/components/ActivityList";
import Icon from "@/components/Icon";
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
    ["Members", users.count, "/owner/users", "user"], ["Problems", problems.count, "/problems", "compass"], ["Solutions", solutions.count, "/problems", "check"],
    ["Trusted Helpers", trusted.count, "/helpers", "shield"], ["Suspended", suspended.count, "/owner/users?show=suspended", "close"],
    ["Open reports", (problemReports.count ?? 0) + (memberReports.count ?? 0), "/owner/reports", "flag"],
  ] as const;

  return (
    <OwnerShell title="Overview">
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map(([label, value, href, icon]) => (
          <Link key={label} href={href} className="card card-hover !p-4 sm:!p-5">
            <span className="flex items-center justify-between gap-2 text-xs font-bold text-muted">
              {label}<span className="rounded-full bg-brand/10 p-2 text-brand"><Icon name={icon} className="size-4" /></span>
            </span>
            <b className="font-display mt-2 block text-3xl font-bold">{value ?? "–"}</b>
          </Link>
        ))}
      </div>
      <div className="mt-10 flex items-center justify-between">
        <h2 className="section-title">Recent activity</h2>
        <Link href="/activity" className="link">See all</Link>
      </div>
      <div className="mt-4">
        {activity.data?.length ? <ActivityList items={activity.data as unknown as Activity[]} /> : <Empty kind="fix">Nothing yet.</Empty>}
      </div>
    </OwnerShell>
  );
}
