import { catStyle } from "@/lib/categories";
import CategoryArt from "@/components/CategoryArt";
import UserLink from "@/components/UserLink";
import { ViewTransition } from "react";
import Empty from "@/components/Empty";
import Flame from "@/components/Flame";
import Link from "next/link";
import { notFound } from "next/navigation";
import ActionButton from "@/components/ActionButton";
import ShareButton from "@/components/ShareButton";
import Avatar from "@/components/Avatar";
import RichText from "@/components/RichText";
import TrustedBadge from "@/components/TrustedBadge";
import Crown from "@/components/Crown";
import OwnerBadge from "@/components/OwnerBadge";
import EditSolution from "@/components/EditSolution";
import SolutionForm from "@/components/SolutionForm";
import { acceptSolution, deleteProblem, deleteSolution, reportProblem, setVote } from "@/app/actions/content";
import { createClient, getUserId } from "@/lib/supabase/server";
import { formatDate } from "@/lib/constants";
import { photoUrl } from "@/lib/photos";

type Author = { username: string; is_owner: boolean; is_trusted: boolean; avatar_path: string | null; frame: string | null; streak: number; streak_day: string | null } | null;
type Detail = {
  id: string; author_id: string; title: string; description: string; category: string;
  image_path: string | null; created_at: string; profiles: Author;
};
type Solution = {
  id: string; author_id: string; body: string; votes: number; accepted: boolean;
  created_at: string; profiles: Author;
};

export default async function ProblemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const [userId, found, replies] = await Promise.all([
    getUserId(),
    supabase.from("problems")
      .select("id, author_id, title, description, category, image_path, created_at, profiles!problems_author_id_fkey(username, is_owner, is_trusted, avatar_path, frame, streak, streak_day)")
      .eq("id", id).maybeSingle(),
    supabase.from("solutions")
      .select("id, author_id, body, votes, accepted, created_at, profiles!solutions_author_id_fkey(username, is_owner, is_trusted, avatar_path, frame, streak, streak_day)")
      .eq("problem_id", id)
      .order("accepted", { ascending: false }).order("votes", { ascending: false }).order("created_at"),
  ]);
  if (found.error || replies.error) throw new Error("Could not load this problem.");
  if (!found.data) notFound();

  const problem = found.data as unknown as Detail;
  const solutions = (replies.data ?? []) as unknown as Solution[];
  const isOwner = userId === problem.author_id;
  const answeredByOthers = solutions.some((s) => s.author_id !== problem.author_id);

  let siteOwner = false;
  if (userId) {
    const { data } = await supabase.from("profiles").select("is_owner").eq("id", userId).maybeSingle();
    siteOwner = Boolean(data?.is_owner);
  }

  let voted = new Set<string>();
  if (userId && solutions.length) {
    const { data } = await supabase.from("votes").select("solution_id").in("solution_id", solutions.map((s) => s.id));
    voted = new Set(data?.map((v) => v.solution_id));
  }

  return (
    <div className="wrap !max-w-3xl py-8 sm:py-12">
      <Link href="/problems" className="link">← All problems</Link>
      <ViewTransition name={`problem-${problem.id}`} share="morph" default="none">
      <article className="card relative mt-4 break-words !p-5 sm:!p-8">
        <span aria-hidden className={`seam ${solutions.length ? "seam-answered" : ""}`} />
        <p style={catStyle(problem.category)} className="flex items-center gap-3 text-sm font-extrabold text-[var(--cat)]">
          <span className="rounded-2xl bg-[color-mix(in_srgb,var(--cat)_14%,transparent)] p-2"><CategoryArt name={problem.category} className="size-10" /></span>
          {problem.category}
        </p>
        <h1 className="mt-4 text-2xl font-bold sm:text-4xl">{problem.title}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-x-2 text-sm text-muted">
          <Avatar name={problem.profiles?.username} path={problem.profiles?.avatar_path} frame={problem.profiles?.frame} />
          <UserLink username={problem.profiles?.username}>@{problem.profiles?.username}</UserLink>
          <OwnerBadge show={problem.profiles?.is_owner} />
          <TrustedBadge show={problem.profiles?.is_trusted} />
          <Flame user={problem.profiles} />
          <span>· {formatDate(problem.created_at)}</span>
        </p>
        <div className="mt-6 leading-relaxed"><RichText text={problem.description} /></div>
        {problem.image_path && (
          <a href={photoUrl(problem.image_path)} target="_blank" rel="noreferrer" className="mt-6 block">
            <img src={photoUrl(problem.image_path)} alt={`Photo for: ${problem.title}`}
              className="max-h-[32rem] w-full rounded-2xl border border-line bg-panel object-contain" />
          </a>
        )}
      </article>
      </ViewTransition>

      <div className="mt-4 flex flex-wrap items-start gap-3 [&>div]:contents">
      <div className="flex flex-wrap items-start gap-3">
        <ShareButton title={problem.title} />
        {userId && !isOwner && (
          <ActionButton action={reportProblem.bind(null, problem.id)} confirmText="Report this problem as harmful or spam?">
            ⚑ Report
          </ActionButton>
        )}
      </div>

      {isOwner && (
        <div className="flex flex-wrap items-start gap-3">
          <Link href={`/problems/${problem.id}/edit`} className="btn-ghost !px-3 !py-2">Edit</Link>
          {!answeredByOthers && (
            <ActionButton action={deleteProblem.bind(null, problem.id)} confirmText="Delete this problem?">
              Delete
            </ActionButton>
          )}
        </div>
      )}

      {siteOwner && (!isOwner || answeredByOthers) && (
        <div>
          <ActionButton action={deleteProblem.bind(null, problem.id)} confirmText="Owner: delete this problem and all its solutions?">
            <Crown /> Delete problem
          </ActionButton>
        </div>
      )}
      </div>

      <h2 className="section-title mt-12">Solutions ({solutions.length})</h2>
      {solutions.length === 0 && <Empty kind="chat" className="mt-4">No solutions yet. Can you help?</Empty>}
      {solutions.map((s) => {
        const mine = userId === s.author_id;
        const hasVoted = voted.has(s.id);
        return (
          <div key={s.id} className={`card relative mt-4 break-words !p-5 sm:!p-6 ${s.accepted ? "!border-gold/70 shadow-[0_0_36px_-10px_rgba(201,166,70,0.55)]" : ""}`}>
            {s.accepted && <p className="chip-gold mb-3">✓ Accepted solution</p>}
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
              <Avatar name={s.profiles?.username} path={s.profiles?.avatar_path} frame={s.profiles?.frame} />
              <UserLink username={s.profiles?.username}>@{s.profiles?.username}</UserLink>
              <OwnerBadge show={s.profiles?.is_owner} />
              <TrustedBadge show={s.profiles?.is_trusted} />
              <Flame user={s.profiles} />
              <span>· {formatDate(s.created_at)}</span>
            </p>
            <div className="mt-3"><RichText text={s.body} /></div>
            <div className="mt-4 flex flex-wrap items-start gap-3">
              {userId && !mine ? (
                <ActionButton action={setVote.bind(null, s.id, !hasVoted)} pressed={hasVoted}
                  className={`${hasVoted ? "btn-primary" : "btn-ghost"} !px-3 !py-2`}>
                  ▲ {s.votes}
                </ActionButton>
              ) : userId ? (
                <span className="py-2 text-sm text-muted">▲ {s.votes}</span>
              ) : (
                <Link href={`/login?next=/problems/${problem.id}`} className="btn-ghost !px-3 !py-2">▲ {s.votes}</Link>
              )}
              {isOwner && !mine && (
                <ActionButton action={acceptSolution.bind(null, s.id)}>
                  {s.accepted ? "Undo accept" : "Accept"}
                </ActionButton>
              )}
              {siteOwner && !mine && (
                <ActionButton action={deleteSolution.bind(null, s.id)} confirmText="Owner: delete this solution?">
                  <Crown /> Delete
                </ActionButton>
              )}
              {mine && (
                <>
                  <ActionButton action={deleteSolution.bind(null, s.id)} confirmText="Delete your solution?">Delete</ActionButton>
                  <EditSolution id={s.id} body={s.body} />
                </>
              )}
            </div>
          </div>
        );
      })}

      {userId ? <SolutionForm problemId={problem.id} /> : (
        <Link href={`/login?next=/problems/${problem.id}`} className="btn-primary mt-6">Log in to share a solution</Link>
      )}
    </div>
  );
}
