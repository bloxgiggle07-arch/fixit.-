import Empty from "@/components/Empty";
import Link from "next/link";
import ActionButton from "@/components/ActionButton";
import Avatar from "@/components/Avatar";
import OwnerBadge from "@/components/OwnerBadge";
import GrantFrame from "@/components/GrantFrame";
import OwnerShell from "@/components/OwnerShell";
import TrustedBadge from "@/components/TrustedBadge";
import { setSuspended, setTrusted } from "@/app/actions/owner";
import { requireOwner } from "@/lib/owner";
import { formatDate } from "@/lib/constants";

export const metadata = { title: "Members" };
const PAGE_SIZE = 20;

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; show?: string }> }) {
  const supabase = await requireOwner();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20) : "";
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);

  const { data: bans, error: banError } = await supabase.from("suspensions").select("user_id");
  if (banError) throw new Error("Could not load members.");
  const suspended = new Set(bans.map((b) => b.user_id));

  let query = supabase.from("profiles").select("id, username, reputation, created_at, is_owner, is_trusted, avatar_path")
    .order("created_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  if (q) query = query.ilike("username", `%${q.replace(/_/g, "\\_")}%`);
  if (params.show === "suspended") query = query.in("id", [...suspended]);
  const { data, error } = await query;
  if (error) throw new Error("Could not load members.");

  const href = (p: number) => `/owner/users?${new URLSearchParams({ ...(q && { q }), ...(params.show === "suspended" && { show: "suspended" }), page: String(p) })}`;

  return (
    <OwnerShell title={params.show === "suspended" ? "Suspended members" : "Members"}>
      <form action="/owner/users" className="mt-5 flex gap-2">
        <input name="q" defaultValue={q} placeholder="Search usernames" aria-label="Search usernames" className="field" />
        <button className="btn-primary">Search</button>
      </form>
      {data.length === 0 && <Empty kind="search" className="mt-5">No members found.</Empty>}
      {data.slice(0, PAGE_SIZE).map((u) => (
        <div key={u.id} data-member={u.username} className="card mt-3 !p-4">
          <div className="flex items-center gap-3">
            <Avatar name={u.username} path={u.avatar_path} className="size-10" />
            <div className="min-w-0">
              <p className="break-words font-bold">
                <Link href={`/u/${u.username}`} className="hover:text-brand">@{u.username}</Link>
                <OwnerBadge show={u.is_owner} /><TrustedBadge show={u.is_trusted} />
                {suspended.has(u.id) && <span className="ml-2 text-xs text-red-300">Suspended</span>}
              </p>
              <p className="text-xs text-muted">{u.reputation} pts · joined {formatDate(u.created_at)}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <ActionButton action={setTrusted.bind(null, u.id, !u.is_trusted)}>
              {u.is_trusted ? "Remove Trusted" : "Make Trusted Helper"}
            </ActionButton>
            {!u.is_owner && (
              <ActionButton action={setSuspended.bind(null, u.id, !suspended.has(u.id))}
                confirmText={suspended.has(u.id) ? undefined : `Suspend @${u.username}? They can still read, but not post, vote or message.`}>
                {suspended.has(u.id) ? "Restore account" : "Suspend"}
              </ActionButton>
            )}
          </div>
          <GrantFrame userId={u.id} />
        </div>
      ))}
      <div className="mt-6 flex justify-between">
        {page > 1 ? <Link href={href(page - 1)} className="btn-ghost">← Previous</Link> : <span />}
        {data.length > PAGE_SIZE && <Link href={href(page + 1)} className="btn-ghost">Next →</Link>}
      </div>
    </OwnerShell>
  );
}
