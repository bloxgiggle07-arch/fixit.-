import Link from "next/link";
import { createClient, getUserId } from "@/lib/supabase/server";
import { signOut } from "@/app/actions/auth";
import Avatar from "./Avatar";
import Heartbeat from "./Heartbeat";
import BottomNav from "./BottomNav";
import Crown from "./Crown";
import Logo from "./Logo";
import MobileMenu from "./MobileMenu";
import LiveBadge from "./LiveBadge";

export default async function Navbar() {
  const userId = await getUserId();
  let profile: { username: string; reputation: number; is_owner: boolean; avatar_path: string | null; frame: string | null } | null = null;
  let unread = 0;
  let unreadMessages = 0;
  let suspended = false;
  if (userId) {
    const supabase = await createClient();
    const [me, notes, mail, ban] = await Promise.all([
      supabase.from("profiles").select("username, reputation, is_owner, avatar_path, frame").eq("id", userId).maybeSingle(),
      supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
      supabase.from("messages").select("id", { count: "exact", head: true }).eq("recipient_id", userId).is("read_at", null),
      supabase.from("suspensions").select("user_id").eq("user_id", userId).maybeSingle(),
    ]);
    profile = me.data;
    unread = notes.count ?? 0;
    unreadMessages = mail.count ?? 0;
    suspended = Boolean(ban.data);
  }

  const links = (
    <>
      <Link href="/problems" className="nav-link">Problems</Link>
      <Link href="/servers" className="nav-link">Communities</Link>
      <Link href="/weekly" className="nav-link">Weekly</Link>
      <Link href="/activity" className="nav-link">Activity</Link>
      <Link href="/helpers" className="nav-link">Helpers</Link>
      <Link href="/leaderboard" className="nav-link">Leaderboard</Link>
    </>
  );

  const account = userId ? (
    <>
      {profile && (
        <Link href={`/u/${profile.username}`} className="flex items-center gap-2 py-2 text-sm text-muted hover:text-white">
          <Avatar name={profile.username} path={profile.avatar_path} frame={profile.frame} />
          <span>@{profile.username} · <b className="text-gold">{profile.reputation} pts</b></span>
        </Link>
      )}
      {profile?.is_owner && <Link href="/owner" className="btn-ghost !py-2"><Crown /> Dashboard</Link>}
      <Link href="/settings" className="btn-ghost !py-2 xl:hidden">Edit profile</Link>
      <Link href="/problems/new" className="btn-primary !py-2 xl:!hidden">Post a problem</Link>
      <form action={signOut}>
        <button className="btn-ghost w-full !py-2">Log out</button>
      </form>
    </>
  ) : (
    <>
      <Link href="/login" className="btn-ghost !py-2">Log in</Link>
      <Link href="/signup" className="btn-primary !py-2">Sign up</Link>
    </>
  );

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-gold/20 bg-ink/80 backdrop-blur-lg">
        <nav className="wrap flex h-16 items-center justify-between gap-3">
          <Link href="/" aria-label="FIXIT home"><Logo /></Link>
          <div className="hidden items-center gap-5 text-sm xl:flex">{links}</div>
          <div className="ml-auto flex items-center gap-3 xl:ml-0">
            {userId && <LiveBadge kind="messages" userId={userId} initial={unreadMessages} />}
            {userId && <LiveBadge kind="notifications" userId={userId} initial={unread} />}
            <div className="hidden items-center gap-3 xl:flex">{account}</div>
            <MobileMenu>
              {links}
              {account}
            </MobileMenu>
          </div>
        </nav>
      </header>
      {suspended && (
        <p role="alert" className="wrap mt-3 rounded-xl border border-red-400/50 bg-red-950/60 py-3 text-center text-sm text-red-200">
          Your account is suspended. You can read FIXIT, but you can&apos;t post, vote or send messages.
        </p>
      )}
      {userId && <Heartbeat />}
      <BottomNav username={profile?.username} />
    </>
  );
}
