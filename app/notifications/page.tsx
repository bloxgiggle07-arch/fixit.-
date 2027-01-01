import Empty from "@/components/Empty";
import { redirect } from "next/navigation";
import ActionButton from "@/components/ActionButton";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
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
};

const icons = {
  reply: "chat", vote: "spark", accepted: "check", mention: "chat", follow: "user",
  follow_request: "user", follow_accepted: "user", level_up: "star", reward: "trophy",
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
    <div className="wrap !max-w-2xl py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Notifications</h1>
        {notes.some((n) => !n.read_at) && <ActionButton action={markAllRead}>Mark all read</ActionButton>}
      </div>
      {notes.length === 0 && (
        <Empty kind="bell" className="mt-8">Nothing yet. Replies, upvotes, accepted answers, @mentions, followers and rewards appear here.</Empty>
      )}
      <ul className="mt-6 space-y-3">
        {notes.map((n) => (
          <li key={n.id}>
            <form action={openNotification.bind(null, n.id)}>
              <button className={`card card-hover relative flex w-full cursor-pointer items-center gap-4 overflow-hidden !rounded-2xl !p-4 text-left ${n.read_at ? "opacity-70" : "!border-brand/60"}`}>
                {!n.read_at && <span aria-hidden className="seam" />}
                <span className="relative shrink-0">
                  <Avatar name={n.actor?.username} path={n.actor?.avatar_path} className="size-11" />
                  <span className={`absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border-2 border-surface ${n.type === "accepted" || n.type === "reward" || n.type === "level_up" ? "bg-gold text-ink" : "bg-brand text-ink"}`}>
                    <Icon name={icons[n.type]} className="size-3.5" />
                  </span>
                </span>
                <span className="min-w-0 flex-1 break-words text-sm">
                  {n.type !== "level_up" && n.type !== "reward" && <b className="text-gold">@{n.actor?.username} </b>}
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
