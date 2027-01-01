import Empty from "@/components/Empty";
import Link from "next/link";
import { redirect } from "next/navigation";
import Avatar from "@/components/Avatar";
import LiveRefresh from "@/components/LiveRefresh";
import { createClient, getUserId } from "@/lib/supabase/server";
import { formatTime } from "@/lib/time";

export const metadata = { title: "Messages" };

type Row = { other_id: string; username: string; avatar_path: string | null; body: string; sent_by_me: boolean; created_at: string; unread: number };

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const { to } = await searchParams;
  const wanted = typeof to === "string" ? to.trim().replace(/^@/, "").toLowerCase() : "";
  if (/^[a-z0-9_]{3,20}$/.test(wanted)) redirect(`/messages/${wanted}`);
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/messages");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("inbox");
  if (error) throw new Error("Could not load messages.");
  const rows = data as Row[];

  return (
    <div className="wrap !max-w-2xl py-10">
      <LiveRefresh table="messages" />
      <h1 className="page-title">Messages</h1>
      <form action="/messages" className="mt-5 flex gap-2">
        <input name="to" required aria-label="Username" placeholder="Start a chat: type a username" className="field" />
        <button className="btn-primary">Open</button>
      </form>
      {rows.length === 0 && <Empty kind="chat" className="mt-6">No conversations yet. Open a member&apos;s profile and tap Message.</Empty>}
      <ul className="mt-6 space-y-2">
        {rows.map((c) => (
          <li key={c.other_id}>
            <Link href={`/messages/${c.username}`} className={`card card-hover flex items-center gap-3 !rounded-2xl !p-3.5 ${c.unread ? "!border-brand/60" : ""}`}>
              <Avatar name={c.username} path={c.avatar_path} className="size-12 text-lg" />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <b className="truncate">@{c.username}</b>
                  <span className="shrink-0 text-xs text-muted">{formatTime(c.created_at)}</span>
                </span>
                <span className={`block truncate text-sm ${c.unread ? "font-bold" : "text-muted"}`}>{c.sent_by_me && "You: "}{c.body}</span>
              </span>
              {c.unread > 0 && <span aria-label={`${c.unread} unread`} className="min-w-6 rounded-full bg-brand px-1.5 text-center text-xs font-black leading-6 text-ink">{c.unread}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
