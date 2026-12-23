import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-line py-8 text-sm text-muted">
      <div className="wrap flex flex-col justify-between gap-4 sm:flex-row">
        <p>FIXIT — everyday problems, solved together.</p>
        <div className="flex gap-5">
          <Link href="/problems" className="hover:text-white">Problems</Link>
          <Link href="/leaderboard" className="hover:text-white">Leaderboard</Link>
          <Link href="/problems/new" className="hover:text-white">Post a problem</Link>
        </div>
      </div>
    </footer>
  );
}
