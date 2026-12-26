import Link from "next/link";
import { redirect } from "next/navigation";
import ActionButton from "@/components/ActionButton";
import PrivacyForm from "@/components/PrivacyForm";
import { acceptFollow, removeFollower } from "@/app/actions/follow";
import { setBlock } from "@/app/actions/social";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata = { title: "Privacy" };

type Row = { id: string; profiles: { username: string } | null };

export default async function PrivacyPage() {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/settings/privacy");
  const supabase = await createClient();
  const [settings, requests, blocks] = await Promise.all([
    supabase.from("privacy_settings").select("private, dm, follow, activity, followers, following, online, achievements").eq("user_id", userId).single(),
    supabase.from("follows").select("id:follower_id, profiles!follows_follower_id_fkey(username)")
      .eq("followee_id", userId).eq("status", "pending").order("created_at", { ascending: false }).limit(100),
    supabase.from("blocks").select("id:blocked_id, profiles!blocks_blocked_id_fkey(username)").order("created_at", { ascending: false }).limit(200),
  ]);
  if (settings.error || requests.error || blocks.error) throw new Error("Could not load your privacy settings.");

  return (
    <div className="wrap !max-w-xl py-8">
      <Link href="/settings" className="text-sm text-gold">← Edit profile</Link>
      <h1 className="mt-2 text-3xl font-black">Privacy</h1>

      <h2 className="mt-8 text-lg font-bold">Follow requests</h2>
      {requests.data.length === 0 && <p className="mt-2 text-sm text-muted">No requests waiting.</p>}
      {(requests.data as unknown as Row[]).map((r) => (
        <div key={r.id} data-request={r.profiles?.username} className="card mt-3 flex flex-wrap items-center justify-between gap-2 !p-3">
          <Link href={`/u/${r.profiles?.username}`} className="font-bold">@{r.profiles?.username}</Link>
          <span className="flex gap-2">
            <ActionButton action={acceptFollow.bind(null, r.id)}>Accept</ActionButton>
            <ActionButton action={removeFollower.bind(null, r.id)}>Decline</ActionButton>
          </span>
        </div>
      ))}

      <PrivacyForm initial={settings.data} />

      <h2 className="mt-10 text-lg font-bold">Blocked members</h2>
      {blocks.data.length === 0 && <p className="mt-2 text-sm text-muted">You haven&apos;t blocked anyone.</p>}
      {(blocks.data as unknown as Row[]).map((b) => (
        <div key={b.id} className="card mt-3 flex items-center justify-between gap-2 !p-3">
          <span className="font-bold">@{b.profiles?.username}</span>
          <ActionButton action={setBlock.bind(null, b.id, false)}>Unblock</ActionButton>
        </div>
      ))}
    </div>
  );
}
