import Link from "next/link";
import { createClient, getUserId } from "@/lib/supabase/server";
import { signOut } from "@/app/actions/auth";
import Avatar from "./Avatar";
import Celebrate from "./Celebrate";
import Heartbeat from "./Heartbeat";
import BottomNav from "./BottomNav";
import AccountMenu from "./AccountMenu";
import Icon from "./Icon";
import NavLinks from "./NavLinks";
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

  const items = userId ? (
    <>
      {profile && (
        <Link href={`/u/${profile.username}`} className="menu-item !min-h-14">
          <Avatar name={profile.username} path={profile.avatar_path} frame={profile.frame} className="size-9" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate">@{profile.username}</span>
            <span className="text-xs text-gold">{profile.reputation} pts</span>
          </span>
        </Link>
      )}
      {profile?.is_owner && <Link href="/owner" className="menu-item"><Icon name="crown" className="size-5 text-gold" />Dashboard</Link>}
      <Link href="/welcome" className="menu-item"><Icon name="compass" className="size-5 text-brand" />My topics</Link>
      <Link href="/settings" className="menu-item"><Icon name="settings" className="size-5 text-brand" />Edit profile</Link>
      <form action={signOut}>
        <button className="menu-item"><Icon name="logout" className="size-5 text-muted" />Log out</button>
      </form>
    </>
  ) : null;

  const guest = (
    <>
      <Link href="/login" className="btn-ghost">Log in</Link>
      <Link href="/signup" className="btn-primary">Sign up</Link>
    </>
  );

  return (
    <>
      <header style={{ viewTransitionName: "site-header" }} className="sticky top-0 z-20 px-2 pt-2 sm:px-4 sm:pt-3">
        <nav className="glass relative mx-auto flex h-16 max-w-6xl items-center gap-2 rounded-full pl-4 pr-2.5 shadow-[0_18px_40px_-24px_#000]">
          <Link href="/" aria-label="FIXIT home"><Logo /></Link>
          <div className="ml-6 hidden items-center gap-1 text-sm lg:flex"><NavLinks /></div>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {userId && <LiveBadge kind="messages" userId={userId} initial={unreadMessages} />}
            {userId && <LiveBadge kind="notifications" userId={userId} initial={unread} />}
            <div className="hidden items-center gap-2 lg:flex">
              {userId ? (
                <>
                  <Link href="/problems/new" className="btn-primary"><Icon name="plus" className="size-4" />Post</Link>
                  <AccountMenu trigger={<Avatar name={profile?.username} path={profile?.avatar_path} frame={profile?.frame} className="size-10" />}>{items}</AccountMenu>
                </>
              ) : guest}
            </div>
            <MobileMenu>
              <NavLinks menu />
              <div className="my-1 h-px shrink-0 bg-line" />
              {items ?? <div className="grid grid-cols-2 gap-2">{guest}</div>}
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
      {userId && <Celebrate userId={userId} />}
      <BottomNav username={profile?.username} />
    </>
  );
}
