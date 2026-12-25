import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import TrustedBadge from "@/components/TrustedBadge";
import UserSafety from "@/components/UserSafety";
import OwnerBadge from "@/components/OwnerBadge";
import ProblemCard from "@/components/ProblemCard";
import { createClient, getUserId } from "@/lib/supabase/server";
import { ACCENTS, formatDate, PROBLEM_FIELDS, type Problem } from "@/lib/constants";
import { badgesFor } from "@/lib/badges";
import { photoUrl, PROFILE_BUCKET } from "@/lib/photos";

type Answer = {
  id: string; body: string; votes: number; accepted: boolean; problem_id: string;
  problems: { title: string } | null;
};

export default async function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  if (!/^[a-z0-9_]{3,20}$/.test(username)) notFound();

  const supabase = await createClient();
  const { data: user, error } = await supabase.from("profiles")
    .select("id, username, reputation, created_at, is_owner, is_trusted, bio, accent, avatar_path, banner_path")
    .eq("username", username).maybeSingle();
  if (error) throw new Error("Could not load this profile.");
  if (!user) notFound();

  const head = { count: "exact" as const, head: true };
  const [viewer, ahead, posted, answered, solutionCount, acceptedCount, voted] = await Promise.all([
    getUserId(),
    supabase.from("profiles").select("*", head).gt("reputation", user.reputation),
    supabase.from("problems").select(PROBLEM_FIELDS, { count: "exact" }).eq("author_id", user.id)
      .order("created_at", { ascending: false }).limit(12),
    supabase.from("solutions").select("id, body, votes, accepted, problem_id, problems(title)")
      .eq("author_id", user.id).order("created_at", { ascending: false }).limit(12),
    supabase.from("solutions").select("*", head).eq("author_id", user.id),
    supabase.from("solutions").select("*", head).eq("author_id", user.id).eq("accepted", true),
    supabase.from("solutions").select("votes").eq("author_id", user.id).gt("votes", 0).limit(1000),
  ]);
  const block = viewer && viewer !== user.id
    ? await supabase.from("blocks").select("blocked_id").eq("blocked_id", user.id).maybeSingle() : null;
  const { data: rewards } = await supabase.from("competition_winners").select("week_start, rank")
    .eq("user_id", user.id).eq("voided", false).order("week_start", { ascending: false });
  const champion = rewards?.filter((r) => r.rank === 1).length ?? 0;
  const podium = rewards?.length ?? 0;
  const problems = (posted.data ?? []) as unknown as Problem[];
  const answers = (answered.data ?? []) as unknown as Answer[];
  const stats = {
    problems: posted.count ?? problems.length,
    solutions: solutionCount.count ?? 0,
    accepted: acceptedCount.count ?? 0,
    upvotes: (voted.data ?? []).reduce((sum, s) => sum + s.votes, 0),
    reputation: user.reputation,
  };
  const accent = ACCENTS[user.accent as keyof typeof ACCENTS] ?? ACCENTS.emerald;

  return (
    <div className="wrap py-6 sm:py-10" style={{ "--accent": accent } as React.CSSProperties}>
      <div className="card animate-rise overflow-hidden !border-[var(--accent)]/50 !p-0 shadow-[0_0_40px_-12px_var(--accent)]">
        <div className={`h-32 border-b border-[var(--accent)]/30 bg-center sm:h-52 ${user.banner_path ? "bg-cover" : ""}`} style={{
          backgroundImage: user.banner_path
            ? `url("${photoUrl(user.banner_path, PROFILE_BUCKET)}")`
            : "repeating-linear-gradient(60deg, rgb(232 195 106 / 0.09) 0 1px, transparent 1px 22px), repeating-linear-gradient(-60deg, rgb(232 195 106 / 0.09) 0 1px, transparent 1px 22px), radial-gradient(ellipse at 15% 130%, color-mix(in srgb, var(--accent) 55%, transparent), transparent 65%), linear-gradient(120deg, #06251b, #0d3b2c 50%, #04130e)",
        }} />
        <div className="p-5 sm:p-8">
          <div className="-mt-16 mb-3 w-fit rounded-full border-2 border-[var(--accent)] bg-ink p-1 shadow-[0_0_28px_var(--accent)] sm:-mt-24">
            <Avatar name={user.username} path={user.avatar_path} className="size-24 text-4xl sm:size-28" />
          </div>
          <h1 className="break-words !font-sans text-2xl font-extrabold sm:text-4xl">@{user.username}<OwnerBadge show={user.is_owner} /><TrustedBadge show={user.is_trusted} /></h1>
          {user.bio && <p className="mt-3 max-w-2xl whitespace-pre-wrap break-words">{user.bio}</p>}
          <p className="mt-3 text-sm text-muted">
            {user.reputation > 0 && ahead.count !== null && <b className="text-[var(--accent)]">Rank #{ahead.count + 1} · </b>}
            Joined {formatDate(user.created_at)}
          </p>
          {viewer === user.id && <Link href="/settings" className="btn-ghost mt-4 !py-2">Edit profile</Link>}
          {viewer && viewer !== user.id && (
            <div className="mt-4">
              <Link href={`/messages/${user.username}`} className="btn-primary !py-2"><Icon name="chat" className="size-4" />Message</Link>
              <UserSafety userId={user.id} username={user.username} blocked={Boolean(block?.data)} />
            </div>
          )}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {Object.entries(stats).reverse().map(([label, value]) => (
          <div key={label} className="card flex flex-col-reverse !p-4 text-center first:max-sm:col-span-2">
            <dt className="text-xs capitalize text-muted">{label}</dt>
            <dd className="font-display text-2xl font-black text-[var(--accent)]">{value}</dd>
          </div>
        ))}
      </dl>

      {podium > 0 && (
        <div className="card mt-4 flex flex-wrap items-center gap-3 !border-gold/70 !p-4 shadow-[0_0_28px_rgba(232,195,106,0.3)]">
          <Icon name="trophy" className="size-8 text-gold" />
          {champion > 0 && <span className="chip !border-gold/60 !text-gold">Weekly Champion ×{champion}</span>}
          <span className="chip">Top 3 finishes ×{podium}</span>
        </div>
      )}

      <h2 className="mt-10 text-xl font-bold">Achievements</h2>
      <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {badgesFor(stats).map((b) => (
          <li key={b.name} className={`card !p-4 ${b.earned ? "!border-gold/70 shadow-[0_0_24px_rgba(232,195,106,0.25)]" : "opacity-55"}`}>
            <Icon name={b.earned ? "trophy" : "Other"} className={`size-7 ${b.earned ? "text-gold" : "text-muted"}`} />
            <p className="mt-2 font-extrabold">{b.name}</p>
            <p className="text-xs text-muted">{b.how}</p>
            <p className="mt-2 text-xs font-bold text-brand">{b.earned ? "Unlocked" : `${b.progress} / ${b.goal}`}</p>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-xl font-bold">Recent problems</h2>
      {problems.length === 0 && <p className="mt-3 text-muted">None yet.</p>}
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {problems.map((p) => <ProblemCard key={p.id} problem={p} />)}
      </div>

      <h2 className="mt-10 text-xl font-bold">Recent solutions</h2>
      {answers.length === 0 && <p className="mt-3 text-muted">None yet.</p>}
      {answers.map((a) => (
        <Link key={a.id} href={`/problems/${a.problem_id}`} className="card card-hover mt-4 block break-words">
          <h3 className="font-bold">{a.problems?.title}</h3>
          <p className="mt-2 line-clamp-2 text-sm text-muted">{a.body}</p>
          <p className="mt-3 text-xs text-muted">▲ {a.votes}{a.accepted && " · ✓ Accepted"}</p>
        </Link>
      ))}
    </div>
  );
}
