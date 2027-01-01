import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Avatar from "@/components/Avatar";
import Chat, { type Message } from "@/components/Chat";
import { DM_FIELDS } from "@/lib/dm";
import TrustedBadge from "@/components/TrustedBadge";
import UserSafety from "@/components/UserSafety";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata = { title: "Chat" };

export default async function ConversationPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  if (!/^[a-z0-9_]{3,20}$/.test(username)) notFound();
  const userId = await getUserId();
  if (!userId) redirect(`/login?next=/messages/${username}`);

  const supabase = await createClient();
  const { data: other } = await supabase.from("profiles").select("id, username, avatar_path, is_trusted").eq("username", username).maybeSingle();
  if (!other || other.id === userId) notFound();
  // other.id comes from the database and userId from the verified session, so this filter is safe.
  const [history, allowed, block] = await Promise.all([
    supabase.from("messages").select(DM_FIELDS)
      .or(`and(sender_id.eq.${userId},recipient_id.eq.${other.id}),and(sender_id.eq.${other.id},recipient_id.eq.${userId})`)
      .order("created_at", { ascending: false }).limit(100),
    supabase.rpc("can_message", { other: other.id }),
    supabase.from("blocks").select("blocked_id").eq("blocked_id", other.id).maybeSingle(),
  ]);
  if (history.error) throw new Error("Could not load this conversation.");

  return (
    <div className="wrap !max-w-2xl py-4">
      <div className="card flex items-center gap-3 !rounded-full !p-2">
        <Link href="/messages" aria-label="Back to messages" className="flex size-10 items-center justify-center rounded-full text-brand transition hover:bg-white/5">←</Link>
        <Avatar name={other.username} path={other.avatar_path} className="size-10" />
        <Link href={`/u/${other.username}`} className="min-w-0 truncate font-bold hover:text-brand">@{other.username}</Link>
        <TrustedBadge show={other.is_trusted} compact />
      </div>
      <Chat key={other.id} me={userId} other={other.id} initial={(history.data as Message[]).reverse()} canSend={allowed.data === true} />
      <UserSafety userId={other.id} username={other.username} blocked={Boolean(block.data)} />
    </div>
  );
}
