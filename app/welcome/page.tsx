import Link from "next/link";
import { redirect } from "next/navigation";
import ProblemCard from "@/components/ProblemCard";
import TopicPicker from "@/components/TopicPicker";
import { createClient } from "@/lib/supabase/server";
import { PROBLEM_FIELDS, type Problem } from "@/lib/constants";
import { topicsOf } from "@/lib/topics";

export const metadata = { title: "Getting started" };

function Step({ n, done, title, children }: { n: number; done: boolean; title: string; children: React.ReactNode }) {
  return (
    <section className="card relative mt-4 !p-5 sm:!p-6">
      <div className="flex items-center gap-3">
        <span className={`font-display flex size-9 shrink-0 items-center justify-center rounded-full border text-sm font-bold ${done ? "border-gold bg-gold text-ink" : "border-brand/40 bg-brand/10 text-brand"}`}>
          {done ? "✓" : n}
        </span>
        <h2 className="text-lg font-semibold">{title}{done && <span className="sr-only"> (done)</span>}</h2>
      </div>
      {children}
    </section>
  );
}

export default async function WelcomePage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) redirect("/login?next=/welcome");

  const topics = topicsOf(user.user_metadata);
  let open = supabase.from("problems").select(PROBLEM_FIELDS).eq("solution_count", 0).neq("author_id", user.id)
    .order("created_at", { ascending: false }).limit(2);
  if (topics.length) open = open.in("category", topics);

  const [profile, posted, solved, waiting] = await Promise.all([
    supabase.from("profiles").select("username, bio, avatar_path").eq("id", user.id).maybeSingle(),
    supabase.from("problems").select("id", { count: "exact", head: true }).eq("author_id", user.id),
    supabase.from("solutions").select("id", { count: "exact", head: true }).eq("author_id", user.id),
    open,
  ]);
  const ready = Boolean(profile.data?.avatar_path || profile.data?.bio);
  const joined = Boolean(posted.count || solved.count);
  const list = (waiting.data ?? []) as unknown as Problem[];
  const done = [topics.length > 0, joined, ready].filter(Boolean).length;

  return (
    <div className="wrap !max-w-3xl py-8 sm:py-12">
      <h1 className="page-title">Welcome{profile.data ? `, @${profile.data.username}` : ""}</h1>
      <p className="mt-2 text-muted">Three quick steps to get going. {done} of 3 done.</p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-panel">
        <div className="h-full rounded-full bg-gradient-to-r from-brand to-gold transition-all duration-700" style={{ width: `${(done / 3) * 100}%` }} />
      </div>

      <Step n={1} done={topics.length > 0} title="Pick your topics">
        <p className="mt-2 text-sm text-muted">Problems in these topics show up first on your home page.</p>
        <TopicPicker chosen={topics} />
      </Step>

      <Step n={2} done={joined} title="Help someone, or ask">
        <p className="mt-2 text-sm text-muted">
          {list.length ? "These are still waiting for a first answer." : "Nothing is waiting for an answer right now."}
        </p>
        {list.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">{list.map((p) => <ProblemCard key={p.id} problem={p} />)}</div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/problems/new" className="btn-primary">Post a problem</Link>
          <Link href="/problems" className="btn-ghost">Browse problems</Link>
        </div>
      </Step>

      <Step n={3} done={ready} title="Make your profile yours">
        <p className="mt-2 text-sm text-muted">Add a picture or a short bio so people know who is helping them.</p>
        <Link href="/settings" className="btn-ghost mt-4">Edit profile</Link>
      </Step>

      <p className="mt-6 text-center text-sm text-muted">
        Please read the <Link href="/rules" className="link">community rules</Link>.{" "}
        <Link href="/" className="link">{done === 3 ? "Go to home" : "Skip for now"}</Link>
      </p>
    </div>
  );
}
