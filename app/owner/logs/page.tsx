import Empty from "@/components/Empty";
import Link from "next/link";
import OwnerShell from "@/components/OwnerShell";
import { requireOwner } from "@/lib/owner";
import { formatTime } from "@/lib/time";

export const metadata = { title: "Admin logs" };
const PAGE_SIZE = 30;

type Log = { id: number; action: string; detail: string; created_at: string; actor: { username: string } | null; target: { username: string } | null };

export default async function LogsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const supabase = await requireOwner();
  const page = Math.max(1, Math.floor(Number((await searchParams).page)) || 1);
  const { data, error } = await supabase.from("admin_logs")
    .select("id, action, detail, created_at, actor:profiles!admin_logs_actor_id_fkey(username), target:profiles!admin_logs_target_id_fkey(username)")
    .order("id", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  if (error) throw new Error("Could not load the logs.");
  const logs = data as unknown as Log[];

  return (
    <OwnerShell title="Activity log">
      {logs.length === 0 && <Empty kind="fix" className="mt-5">No owner actions yet.</Empty>}
      <ul className="mt-5 space-y-2">
        {logs.slice(0, PAGE_SIZE).map((l) => (
          <li key={l.id} className="card !p-4 text-sm">
            <p className="break-words"><b>{l.action}</b>{l.target && <> · <span className="text-gold">@{l.target.username}</span></>}</p>
            {l.detail && <p className="line-clamp-2 break-words text-muted">{l.detail}</p>}
            <p className="text-xs text-muted">@{l.actor?.username} · {formatTime(l.created_at)}</p>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex justify-between">
        {page > 1 ? <Link href={`/owner/logs?page=${page - 1}`} className="btn-ghost">← Newer</Link> : <span />}
        {logs.length > PAGE_SIZE && <Link href={`/owner/logs?page=${page + 1}`} className="btn-ghost">Older →</Link>}
      </div>
    </OwnerShell>
  );
}
