import Link from "next/link";
import { createClient, getUserId } from "@/lib/supabase/server";
import { signOut } from "@/app/actions/auth";
import Avatar from "./Avatar";
import BottomNav from "./BottomNav";
import Crown from "./Crown";
import Logo from "./Logo";
import MobileMenu from "./MobileMenu";
import NotificationBell from "./NotificationBell";

export default async function Navbar() {
  const userId = await getUserId();
  let profile: { username: string; reputation: number; is_owner: boolean; avatar_path: string | null } | null = null;
  let unread = 0;
  if (userId) {
    const supabase = await createClient();
    const [me, notes] = await Promise.all([
      supabase.from("profiles").select("username, reputation, is_owner, avatar_path").eq("id", userId).maybeSingle(),
      supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    ]);
    profile = me.data;
    unread = notes.count ?? 0;
  }

  const links = (
    <>
      <Link href="/problems" className="nav-link">Problems</Link>
      <Link href="/leaderboard" className="nav-link">Leaderboard</Link>
      <Link href="/ai" className="nav-link">FIXIT AI</Link>
    </>
  );

  const account = userId ? (
    <>
      {profile && (
        <Link href={`/u/${profile.username}`} className="flex items-center gap-2 py-2 text-sm text-muted hover:text-white">
          <Avatar name={profile.username} path={profile.avatar_path} />
          <span>@{profile.username} · <b className="text-gold">{profile.reputation} pts</b></span>
        </Link>
      )}
      {profile?.is_owner && <Link href="/owner" className="btn-ghost !py-2"><Crown /> Owner</Link>}
      <Link href="/settings" className="btn-ghost !py-2 md:hidden">Edit profile</Link>
      <Link href="/problems/new" className="btn-primary !py-2 lg:!inline-flex md:!hidden">Post a problem</Link>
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
          <div className="hidden items-center gap-6 text-sm md:flex">{links}</div>
          <div className="ml-auto flex items-center gap-3 md:ml-0">
            {userId && <NotificationBell userId={userId} initial={unread} />}
            <div className="hidden items-center gap-3 md:flex">{account}</div>
            <MobileMenu>
              {links}
              {account}
            </MobileMenu>
          </div>
        </nav>
      </header>
      <BottomNav username={profile?.username} />
    </>
  );
}
