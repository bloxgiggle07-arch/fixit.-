import Link from "next/link";
import Logo from "./Logo";

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-panel/60 py-10 text-sm text-muted">
      <div className="wrap flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
        <div>
          <Logo />
          <p className="mt-2">Everyday problems, solved together.</p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 font-semibold">
          <Link href="/problems" className="transition hover:text-brand">Problems</Link>
          <Link href="/leaderboard" className="transition hover:text-brand">Leaderboard</Link>
          <Link href="/rules" className="transition hover:text-brand">Community rules</Link>
          <Link href="/problems/new" className="transition hover:text-brand">Post a problem</Link>
        </div>
      </div>
    </footer>
  );
}
