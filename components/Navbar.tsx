import Link from "next/link";
import { createClient, getUserId } from "@/lib/supabase/server";
import { signOut } from "@/app/actions/auth";
import Crown from "./Crown";
import Logo from "./Logo";
import MobileMenu from "./MobileMenu";

export default async function Navbar() {
  const userId = await getUserId();
  let profile: { username: string; reputation: number; is_owner: boolean } | null = null;
  if (userId) {
    const supabase = await createClient();
    const { data } = await supabase.from("profiles").select("username, reputation, is_owner").eq("id", userId).maybeSingle();
    profile = data;
  }

  const links = (
    <>
      <Link href="/problems" className="py-2 text-muted transition hover:text-white">Problems</Link>
      <Link href="/leaderboard" className="py-2 text-muted transition hover:text-white">Leaderboard</Link>
    </>
  );

  const account = userId ? (
    <>
      {profile && (
        <Link href={`/u/${profile.username}`} className="py-2 text-sm text-muted hover:text-white">
          @{profile.username} · <b className="text-brand">{profile.reputation} pts</b>
        </Link>
      )}
      {profile?.is_owner && <Link href="/owner" className="btn-ghost !py-2"><Crown /> Owner</Link>}
      <Link href="/problems/new" className="btn-primary !py-2">Post a problem</Link>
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
    <header className="sticky top-0 z-20 border-b border-line bg-ink/80 backdrop-blur-xl">
      <nav className="wrap flex h-16 items-center justify-between">
        <Link href="/" aria-label="FIXIT home"><Logo /></Link>
        <div className="hidden items-center gap-6 text-sm md:flex">{links}</div>
        <div className="hidden items-center gap-3 md:flex">{account}</div>
        <MobileMenu>
          {links}
          {account}
        </MobileMenu>
      </nav>
    </header>
  );
}
