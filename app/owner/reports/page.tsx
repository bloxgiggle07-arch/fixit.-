import Empty from "@/components/Empty";
import Link from "next/link";
import ActionButton from "@/components/ActionButton";
import OwnerShell from "@/components/OwnerShell";
import { deleteProblem, dismissReports } from "@/app/actions/content";
import { resolveReport, setSuspended } from "@/app/actions/owner";
import { requireOwner } from "@/lib/owner";
import { formatTime } from "@/lib/time";

export const metadata = { title: "Reports" };

type Report = { problem_id: string; problems: { title: string } | null };
type MemberReport = {
  id: string; reported_id: string; reason: string; created_at: string;
  evidence: { body: string; at: string }[];
  reporter: { username: string } | null; reported: { username: string } | null;
};

export default async function ReportsPage() {
  const supabase = await requireOwner();
  const [content, members] = await Promise.all([
    supabase.from("reports").select("problem_id, problems(title)").order("created_at", { ascending: false }).limit(500),
    supabase.from("user_reports")
      .select("id, reported_id, reason, evidence, created_at, reporter:profiles!user_reports_reporter_id_fkey(username), reported:profiles!user_reports_reported_id_fkey(username)")
      .is("resolved_at", null).order("created_at", { ascending: false }).limit(100),
  ]);
  if (content.error || members.error) throw new Error("Could not load reports.");

  const grouped = new Map<string, { title: string; count: number }>();
  for (const report of content.data as unknown as Report[]) {
    const entry = grouped.get(report.problem_id) ?? { title: report.problems?.title ?? "Untitled", count: 0 };
    entry.count += 1;
    grouped.set(report.problem_id, entry);
  }
  const people = members.data as unknown as MemberReport[];

  return (
    <OwnerShell title="Reports">
      <h2 className="mt-6 text-lg font-bold">Reported problems</h2>
      {grouped.size === 0 && <Empty kind="fix" className="mt-3">Nothing has been reported.</Empty>}
      {[...grouped].map(([id, report]) => (
        <div key={id} className="card mt-3 break-words">
          <Link href={`/problems/${id}`} className="font-bold hover:text-brand">{report.title}</Link>
          <p className="mt-1 text-sm text-muted">{report.count} {report.count === 1 ? "report" : "reports"}</p>
          <div className="mt-4 flex flex-wrap items-start gap-3">
            <ActionButton action={deleteProblem.bind(null, id)} confirmText="Delete this problem and its solutions?">Delete problem</ActionButton>
            <ActionButton action={dismissReports.bind(null, id)}>Keep it</ActionButton>
          </div>
        </div>
      ))}

      <h2 className="mt-10 text-lg font-bold">Reported members</h2>
      {people.length === 0 && <Empty kind="fix" className="mt-3">No open member reports.</Empty>}
      {people.map((r) => (
        <div key={r.id} className="card mt-3 break-words">
          <p><Link href={`/u/${r.reported?.username}`} className="font-bold text-gold">@{r.reported?.username}</Link>
            <span className="text-sm text-muted"> reported by @{r.reporter?.username} · {formatTime(r.created_at)}</span></p>
          <p className="mt-2 text-sm">{r.reason}</p>
          {r.evidence.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-muted">Messages the reporter shared ({r.evidence.length})</summary>
              {r.evidence.map((m, i) => <p key={i} className="mt-2 rounded-xl border border-line bg-ink/60 p-3">{m.body}<span className="block text-xs text-muted">{formatTime(m.at)}</span></p>)}
            </details>
          )}
          <div className="mt-4 flex flex-wrap items-start gap-3">
            <ActionButton action={setSuspended.bind(null, r.reported_id, true)} confirmText="Suspend this member?">Suspend member</ActionButton>
            <ActionButton action={resolveReport.bind(null, r.id)}>Mark resolved</ActionButton>
          </div>
        </div>
      ))}
    </OwnerShell>
  );
}
