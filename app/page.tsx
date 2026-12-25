import Link from "next/link";
import Icon from "@/components/Icon";
import ProblemCard from "@/components/ProblemCard";
import { createClient, getUserId } from "@/lib/supabase/server";
import { CATEGORIES, PROBLEM_FIELDS, type Problem } from "@/lib/constants";

export default async function HomePage() {
  const supabase = await createClient();
  const count = (table: string) => supabase.from(table).select("*", { count: "exact", head: true });

  const [userId, latest, solvers, problems, solutions, members] = await Promise.all([
    getUserId(),
    supabase.from("problems").select(PROBLEM_FIELDS).order("created_at", { ascending: false }).limit(6),
    supabase.from("profiles").select("id, username, reputation").gt("reputation", 0)
      .order("reputation", { ascending: false }).limit(5),
    count("problems"),
    count("solutions"),
    count("profiles"),
  ]);

  const list = (latest.data ?? []) as unknown as Problem[];
  const stats = [
    ["Problems posted", problems.count],
    ["Solutions shared", solutions.count],
    ["Members", members.count],
  ] as const;

  return (
    <>
      <section className="relative overflow-hidden">
        <div aria-hidden className="hero-grid absolute inset-0" />
        <div className="wrap animate-rise relative py-20 text-center sm:py-28">
          <img src="/logo.svg" alt="" className="mx-auto mb-6 size-20 drop-shadow-[0_0_28px_rgba(52,211,153,0.7)]" />
          <p className="chip mx-auto !px-4 !py-1.5">
            Community-powered problem solving
          </p>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-black leading-tight sm:text-6xl">
            Stuck on something?{" "}
            <span className="block bg-gradient-to-r from-emerald-200 via-brand to-emerald-500 bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(52,211,153,0.45)]">Let&apos;s fix it.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-muted sm:text-lg">
            Post an everyday problem, get practical solutions from real people, and earn reputation by helping others.
          </p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/problems/new" className="btn-primary">Post a problem</Link>
            <Link href="/problems" className="btn-ghost">Help someone out</Link>
            <Link href="/ai" className="btn-ghost"><Icon name="spark" className="size-4 text-gold" />Ask FIXIT AI</Link>
          </div>
        </div>
      </section>

      <section className="wrap grid grid-cols-3 gap-3">
        {stats.map(([label, value]) => (
          <div key={label} className="card !p-4 text-center sm:!p-6">
            <p className="gold-text font-display text-3xl font-black sm:text-5xl">{value ?? "—"}</p>
            <p className="mt-1 text-xs text-muted sm:text-sm">{label}</p>
          </div>
        ))}
      </section>

      <section className="wrap mt-20">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-bold sm:text-3xl">Latest problems</h2>
          <Link href="/problems" className="text-sm text-brand hover:underline">View all</Link>
        </div>
        {latest.error ? (
          <p className="card mt-6 text-red-400">Could not load problems. Check your Supabase keys and that schema.sql has been run.</p>
        ) : list.length === 0 ? (
          <div className="card mt-6 text-center">
            <p className="text-muted">No problems yet. Yours can be the first.</p>
            <Link href="/problems/new" className="btn-primary mt-4">Post the first problem</Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => <ProblemCard key={p.id} problem={p} />)}
          </div>
        )}
      </section>

      <section className="wrap mt-20">
        <h2 className="text-2xl font-bold sm:text-3xl">Browse by category</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CATEGORIES.map((c) => (
            <Link key={c} href={`/problems?category=${c}`} className="card card-hover flex flex-col items-center gap-2 !p-5 text-sm font-bold">
              <Icon name={c} className="size-8 text-gold drop-shadow-[0_0_8px_rgba(232,195,106,0.6)]" />{c}
            </Link>
          ))}
        </div>
      </section>

      <section className="wrap mt-20">
        <h2 className="text-2xl font-bold sm:text-3xl">How it works</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ["1. Post", "Describe what's wrong and what you've tried. Earn 1 point."],
            ["2. Solve", "Share what worked for you. Earn 2 points when your answer is accepted as correct."],
            ["3. Climb", "Your points place you on the leaderboard."],
          ].map(([title, text]) => (
            <div key={title} className="card">
              <h3 className="font-bold text-gold">{title}</h3>
              <p className="mt-2 text-sm text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="wrap mt-20">
        <div className="card">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">Top solvers</h2>
            <Link href="/leaderboard" className="text-sm text-brand hover:underline">Leaderboard</Link>
          </div>
          {solvers.data?.length ? (
            <ol className="mt-4 divide-y divide-line">
              {solvers.data.map((u, i) => (
                <li key={u.id} className="flex justify-between py-3">
                  <Link href={`/u/${u.username}`} className="hover:text-brand">#{i + 1} @{u.username}</Link>
                  <b className="text-brand">{u.reputation} pts</b>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-muted">No points earned yet. The top spot is open.</p>
          )}
        </div>
      </section>

      {!userId && (
        <section className="wrap mt-20 text-center">
          <h2 className="text-3xl font-black">Ready to fix something?</h2>
          <Link href="/signup" className="btn-primary mt-6">Join FIXIT free</Link>
        </section>
      )}
    </>
  );
}
