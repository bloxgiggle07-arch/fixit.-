import Link from "next/link";
import { notFound } from "next/navigation";
import OwnerBadge from "@/components/OwnerBadge";
import ProblemCard from "@/components/ProblemCard";
import { createClient, getUserId } from "@/lib/supabase/server";
import { formatDate, PROBLEM_FIELDS, type Problem } from "@/lib/constants";

type Answer = {
  id: string; body: string; votes: number; accepted: boolean; problem_id: string;
  problems: { title: string } | null;
};

export default async function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  if (!/^[a-z0-9_]{3,20}$/.test(username)) notFound();

  const supabase = await createClient();
  const { data: user, error } = await supabase.from("profiles")
    .select("id, username, reputation, created_at, is_owner").eq("username", username).maybeSingle();
  if (error) throw new Error("Could not load this profile.");
  if (!user) notFound();

  const [viewer, ahead, posted, answered] = await Promise.all([
    getUserId(),
    supabase.from("profiles").select("*", { count: "exact", head: true }).gt("reputation", user.reputation),
    supabase.from("problems").select(PROBLEM_FIELDS).eq("author_id", user.id)
      .order("created_at", { ascending: false }).limit(12),
    supabase.from("solutions").select("id, body, votes, accepted, problem_id, problems(title)")
      .eq("author_id", user.id).order("created_at", { ascending: false }).limit(12),
  ]);
  const problems = (posted.data ?? []) as unknown as Problem[];
  const answers = (answered.data ?? []) as unknown as Answer[];

  return (
    <div className="wrap py-12">
      <div className="card animate-rise">
        <h1 className="break-words text-3xl font-black">@{user.username}<OwnerBadge show={user.is_owner} /></h1>
        <p className="mt-2 text-muted">
          <b className="text-brand">{user.reputation} points</b>
          {user.reputation > 0 && ahead.count !== null && ` · Rank #${ahead.count + 1}`}
          {" · "}Joined {formatDate(user.created_at)}
        </p>
        {viewer === user.id && (
          <Link href="/update-password" className="btn-ghost mt-4 !py-2">Change password</Link>
        )}
      </div>

      <h2 className="mt-10 text-xl font-bold">Recent problems</h2>
      {problems.length === 0 && <p className="mt-3 text-muted">None yet.</p>}
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {problems.map((p) => <ProblemCard key={p.id} problem={p} />)}
      </div>

      <h2 className="mt-10 text-xl font-bold">Recent solutions</h2>
      {answers.length === 0 && <p className="mt-3 text-muted">None yet.</p>}
      {answers.map((a) => (
        <Link key={a.id} href={`/problems/${a.problem_id}`} className="card mt-4 block break-words hover:border-brand/60">
          <h3 className="font-bold">{a.problems?.title}</h3>
          <p className="mt-2 line-clamp-2 text-sm text-muted">{a.body}</p>
          <p className="mt-3 text-xs text-muted">▲ {a.votes}{a.accepted && " · ✓ Accepted"}</p>
        </Link>
      ))}
    </div>
  );
}
