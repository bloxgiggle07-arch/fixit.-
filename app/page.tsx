import { catStyle } from "@/lib/categories";
import CategoryArt from "@/components/CategoryArt";
import HeroArt from "@/components/HeroArt";
import { topicsOf } from "@/lib/topics";
import Circuit from "@/components/Circuit";
import Decode from "@/components/Decode";
import Empty from "@/components/Empty";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import ProblemCard from "@/components/ProblemCard";
import { createClient, getUserId } from "@/lib/supabase/server";
import { CATEGORIES, PROBLEM_FIELDS, type Problem } from "@/lib/constants";

export default async function HomePage() {
  const supabase = await createClient();
  const count = (table: string) => supabase.from(table).select("id", { count: "exact", head: true });

  const [userId, latest, solvers, problems, solutions, members] = await Promise.all([
    getUserId(),
    supabase.from("problems").select(PROBLEM_FIELDS).order("created_at", { ascending: false }).limit(6),
    supabase.from("profiles").select("id, username, reputation, avatar_path, frame").gt("reputation", 0)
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

  const me = userId ? (await supabase.auth.getUser()).data.user : null;
  const topics = topicsOf(me?.user_metadata);
  const mine = topics.length
    ? await supabase.from("problems").select(PROBLEM_FIELDS).in("category", topics).neq("author_id", userId!)
        .order("created_at", { ascending: false }).limit(3)
    : null;
  // The same card twice on one page would confuse the card-to-page animation, so these leave the latest list.
  const forYou = (mine?.data ?? []) as unknown as Problem[];
  const shown = new Set(forYou.map((p) => p.id));

  return (
    <>
      <section className="relative -mt-24 overflow-hidden pt-24">
        <div aria-hidden className="hero-grid absolute inset-0" />
        <Circuit />
        <div className={`wrap relative grid items-center gap-12 py-14 sm:py-24 lg:grid-cols-[1.15fr_1fr]`}>
          <div className={`animate-rise text-center lg:text-left`}>
            <h1 className="text-[2.75rem] font-bold leading-[1.08] sm:text-6xl lg:text-7xl">
              Stuck on something?{" "}
              <Decode text="Let's fix it." className="green-text pb-1" />
            </h1>
            <p className={`mx-auto mt-5 max-w-lg text-muted sm:text-lg lg:mx-0`}>
              Post an everyday problem, get practical solutions from real people, and earn reputation by helping others.
            </p>
            <div className={`mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start`}>
              <Link href="/problems/new" className="btn-primary !min-h-13 !px-7 !text-base">Post a problem</Link>
              <Link href="/problems" className="btn-ghost !min-h-13 !px-7 !text-base">Help someone out</Link>
            </div>
          </div>
          <HeroArt />
        </div>
      </section>

      <section className="wrap">
        <dl className="card grid grid-cols-3 divide-x divide-line !px-0 !py-5 text-center">
          {stats.map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse px-2">
              <dt className="text-xs text-muted sm:text-sm">{label}</dt>
              <dd className="font-display green-text text-3xl font-bold sm:text-5xl">{value ?? "–"}</dd>
            </div>
          ))}
        </dl>
      </section>

      {userId && topics.length === 0 && (
        <section className="wrap mt-6">
          <Link href="/welcome" className="card card-hover flex items-center justify-between gap-3 !rounded-2xl !px-5 !py-4">
            <span className="font-semibold">Pick your topics to see problems you care about</span>
            <span className="link shrink-0">Start</span>
          </Link>
        </section>
      )}

      {forYou.length > 0 && (
        <section className="wrap mt-16">
          <div className="flex items-center justify-between">
            <h2 className="section-title">In your topics</h2>
            <Link href="/welcome" className="link">Change topics</Link>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {forYou.map((p) => <ProblemCard key={p.id} problem={p} />)}
          </div>
        </section>
      )}

      <section className="wrap mt-16">
        <div className="flex items-center justify-between">
          <h2 className="section-title">Latest problems</h2>
          <Link href="/problems" className="link">View all</Link>
        </div>
        {latest.error ? (
          <p className="card mt-6 text-red-400">Could not load problems. Check your Supabase keys and that schema.sql has been run.</p>
        ) : list.length === 0 ? (
          <Empty className="mt-6">
            <p>No problems yet. Yours can be the first.</p>
            <Link href="/problems/new" className="btn-primary mt-4">Post the first problem</Link>
          </Empty>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {list.filter((p) => !shown.has(p.id)).map((p) => <ProblemCard key={p.id} problem={p} />)}
          </div>
        )}
      </section>

      <section className="wrap mt-16">
        <h2 className="section-title">Browse by category</h2>
        <div className="mt-6 grid grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-8">
          {CATEGORIES.map((c) => (
            <Link key={c} href={`/problems?category=${c}`} style={catStyle(c)} className="card card-hover group flex flex-col items-center gap-2 !rounded-2xl !px-1 !py-4 text-xs font-bold hover:!border-[var(--cat)]">
              <span className="rounded-2xl bg-[color-mix(in_srgb,var(--cat)_14%,transparent)] p-2 transition duration-300 ease-smooth group-hover:-rotate-6 group-hover:scale-110"><CategoryArt name={c} className="size-11" /></span>
              {c}
            </Link>
          ))}
        </div>
      </section>

      <section className="wrap mt-16 grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="section-title">How it works</h2>
          <ol className="mt-6">
            {[
              ["Post", "Describe what's wrong and what you've tried. Earn 1 point."],
              ["Solve", "Share what worked for you. Earn 2 points when your answer is accepted as correct."],
              ["Climb", "Your points place you on the leaderboard."],
            ].map(([title, text], i) => (
              <li key={title} className="relative flex gap-4 pb-6 last:pb-0 [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:bottom-1 [&:not(:last-child)]:before:left-[1.1rem] [&:not(:last-child)]:before:top-10 [&:not(:last-child)]:before:w-px [&:not(:last-child)]:before:bg-gradient-to-b [&:not(:last-child)]:before:from-brand [&:not(:last-child)]:before:to-transparent">
                <span className="font-display flex size-9 shrink-0 items-center justify-center rounded-full border border-brand/40 bg-brand/10 text-sm font-bold text-brand">{i + 1}</span>
                <span>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="text-sm text-muted">{text}</p>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Top solvers</h2>
            <Link href="/leaderboard" className="link">Leaderboard</Link>
          </div>
          {solvers.data?.length ? (
            <ol className="mt-4 space-y-1">
              {solvers.data.map((u, i) => (
                <li key={u.id}>
                  <Link href={`/u/${u.username}`} className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-brand/10">
                    <span className={`font-display w-6 text-center font-bold ${i === 0 ? "text-gold" : "text-muted"}`}>{i + 1}</span>
                    <Avatar name={u.username} path={u.avatar_path} frame={u.frame} className="size-9" />
                    <span className="min-w-0 flex-1 truncate font-semibold">@{u.username}</span>
                    <b className="shrink-0 text-sm text-gold">{u.reputation} pts</b>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-muted">No points earned yet. The top spot is open.</p>
          )}
        </div>
      </section>

      {!userId && (
        <section className="wrap mt-16">
          <div className="card !border-brand/30 !py-12 text-center">
            <h2 className="text-3xl font-bold">Ready to fix something?</h2>
            <Link href="/signup" className="btn-primary mt-6">Join FIXIT free</Link>
          </div>
        </section>
      )}
    </>
  );
}
