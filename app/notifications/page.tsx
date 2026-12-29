import { redirect } from "next/navigation";
import ActionButton from "@/components/ActionButton";
import Avatar from "@/components/Avatar";
import { markAllRead, openNotification } from "@/app/actions/notifications";
import { createClient, getUserId } from "@/lib/supabase/server";
import { formatDate } from "@/lib/constants";

export const metadata = { title: "Notifications" };

const text = {
  reply: "replied to your problem",
  vote: "upvoted your solution on",
  accepted: "accepted your solution on",
  mention: "mentioned you on",
  follow: "started following you",
  follow_request: "asked to follow you",
  follow_accepted: "accepted your follow request",
  level_up: "You reached level",
  reward: "You unlocked",
  server_mention: "mentioned you in",
  announcement: "posted an announcement in",
  event_reminder: "Starting soon:",
  join_approved: "approved your request to join",
};

type Note = {
  id: string; type: keyof typeof text; detail: string; created_at: string; read_at: string | null;
  actor: { username: string; avatar_path: string | null } | null;
  problems: { title: string } | null;
};

export default async function NotificationsPage() {
  if (!(await getUserId())) redirect("/login?next=/notifications");
  const supabase = await createClient();
  const { data, error } = await supabase.from("notifications")
    .select("id, type, detail, created_at, read_at, actor:profiles!notifications_actor_id_fkey(username, avatar_path), problems(title)")
    .order("created_at", { ascending: false }).limit(50);
  if (error) throw new Error("Could not load notifications.");
  const notes = data as unknown as Note[];

  return (
    <div className="wrap !max-w-2xl py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black sm:text-3xl">Notifications</h1>
        {notes.some((n) => !n.read_at) && <ActionButton action={markAllRead}>Mark all read</ActionButton>}
      </div>
      {notes.length === 0 && (
        <p className="card mt-8 text-muted">Nothing yet. Replies, upvotes, accepted answers, @mentions, followers and rewards appear here.</p>
      )}
      <ul className="mt-6 space-y-3">
        {notes.map((n) => (
          <li key={n.id}>
            <form action={openNotification.bind(null, n.id)}>
              <button className={`card card-hover flex w-full cursor-pointer items-center gap-3 !p-4 text-left ${n.read_at ? "opacity-70" : "!border-brand/70"}`}>
                <Avatar name={n.actor?.username} path={n.actor?.avatar_path} className="size-10" />
                <span className="min-w-0 flex-1 break-words text-sm">
                  {!["level_up", "reward", "event_reminder"].includes(n.type) && <b className="text-gold">@{n.actor?.username} </b>}
                  {text[n.type]} <b>{n.detail || n.problems?.title}</b>
                  <span className="block text-xs text-muted">{formatDate(n.created_at)}</span>
                </span>
                {!n.read_at && <span aria-label="Unread" className="size-2.5 shrink-0 rounded-full bg-brand shadow-[0_0_10px_2px_rgba(52,211,153,0.8)]" />}
              </button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
