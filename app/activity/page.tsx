import Link from "next/link";
import ActivityList, { ACTIVITY_FIELDS, type Activity } from "@/components/ActivityList";
import LiveRefresh from "@/components/LiveRefresh";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Community activity" };
const PAGE_SIZE = 15;
const FILTERS = [["", "All"], ["solved", "Solved"], ["achievement", "Achievements"], ["winner", "Winners"], ["milestone", "Milestones"]];

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ type?: string; page?: string }> }) {
  const params = await searchParams;
  const type = FILTERS.find(([value]) => value === params.type)?.[0] ?? "";
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);

  const supabase = await createClient();
  await supabase.rpc("finalize_weeks");
  let query = supabase.from("activity").select(ACTIVITY_FIELDS).order("id", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  if (type) query = query.eq("type", type);
  const { data, error } = await query;
  if (error) throw new Error("Could not load the activity feed.");
  const items = data as unknown as Activity[];
  const href = (t: string, p = 1) => `/activity?${new URLSearchParams({ ...(t && { type: t }), ...(p > 1 && { page: String(p) }) })}`;

  return (
    <div className="wrap !max-w-2xl py-10">
      {page === 1 && <LiveRefresh table="activity" seconds={30} />}
      <h1 className="text-3xl font-black">Community activity</h1>
      <nav aria-label="Filter" className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map(([value, label]) => (
          <Link key={label} href={href(value)} aria-current={value === type ? "page" : undefined}
            className={`chip shrink-0 !py-2 ${value === type ? "!border-gold !text-gold" : ""}`}>{label}</Link>
        ))}
      </nav>
      <div className="mt-5">
        {items.length === 0 ? <p className="card text-muted">Nothing here yet.</p> : <ActivityList items={items.slice(0, PAGE_SIZE)} />}
      </div>
      <div className="mt-8 flex justify-between">
        {page > 1 ? <Link href={href(type, page - 1)} className="btn-ghost">← Newer</Link> : <span />}
        {items.length > PAGE_SIZE && <Link href={href(type, page + 1)} className="btn-ghost">Older →</Link>}
      </div>
    </div>
  );
}
