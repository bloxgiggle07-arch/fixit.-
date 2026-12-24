import Link from "next/link";
import { notFound } from "next/navigation";
import ActionButton from "@/components/ActionButton";
import { deleteProblem, dismissReports } from "@/app/actions/content";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata = { title: "Owner" };

type Report = { problem_id: string; problems: { title: string } | null };

export default async function OwnerPage() {
  const userId = await getUserId();
  if (!userId) notFound();
  const supabase = await createClient();
  const { data: me } = await supabase.from("profiles").select("is_owner").eq("id", userId).maybeSingle();
  if (!me?.is_owner) notFound();

  const { data, error } = await supabase.from("reports")
    .select("problem_id, problems(title)").order("created_at", { ascending: false }).limit(500);
  if (error) throw new Error("Could not load reports.");

  const grouped = new Map<string, { title: string; count: number }>();
  for (const report of data as unknown as Report[]) {
    const entry = grouped.get(report.problem_id) ?? { title: report.problems?.title ?? "Untitled", count: 0 };
    entry.count += 1;
    grouped.set(report.problem_id, entry);
  }

  return (
    <div className="wrap !max-w-3xl py-12">
      <h1 className="text-3xl font-black">Reported problems</h1>
      {grouped.size === 0 && <p className="card mt-8 text-muted">Nothing has been reported.</p>}
      {[...grouped].map(([id, report]) => (
        <div key={id} className="card mt-4 break-words">
          <Link href={`/problems/${id}`} className="font-bold hover:text-brand">{report.title}</Link>
          <p className="mt-1 text-sm text-muted">{report.count} {report.count === 1 ? "report" : "reports"}</p>
          <div className="mt-4 flex flex-wrap items-start gap-3">
            <ActionButton action={deleteProblem.bind(null, id)} confirmText="Delete this problem and its solutions?">
              Delete problem
            </ActionButton>
            <ActionButton action={dismissReports.bind(null, id)}>Keep it</ActionButton>
          </div>
        </div>
      ))}
    </div>
  );
}
