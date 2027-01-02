import { ViewTransition } from "react";
import Link from "next/link";
import Avatar from "./Avatar";
import CategoryArt from "./CategoryArt";
import TrustedBadge from "./TrustedBadge";
import { catStyle } from "@/lib/categories";
import { formatDate, type Problem } from "@/lib/constants";
import { photoUrl } from "@/lib/photos";
import { plain } from "@/lib/plain";

export default function ProblemCard({ problem }: { problem: Problem }) {
  const answered = problem.solution_count > 0;
  const count = (
    <span className={`${answered ? "chip-gold" : "chip"} shrink-0`}>
      {problem.solution_count} {problem.solution_count === 1 ? "solution" : "solutions"}
    </span>
  );
  const topic = <span className="text-xs font-extrabold text-[var(--cat)]">{problem.category}</span>;
  const title = <h3 className="break-words font-semibold transition group-hover:text-[var(--cat)]">{problem.title}</h3>;

  return (
    <ViewTransition name={`problem-${problem.id}`} share="morph" default="none">
    <Link href={`/problems/${problem.id}`} style={catStyle(problem.category)}
      className="card card-hover group relative flex min-w-0 flex-col overflow-hidden !p-5 hover:!border-[color-mix(in_srgb,var(--cat)_55%,transparent)]">
      <span aria-hidden className={`seam z-10 ${answered ? "seam-answered" : ""}`} />
      {problem.image_path ? (
        // Photo posts read like a magazine cover: big picture, title laid over it.
        <div className="relative -mx-5 -mt-5 overflow-hidden">
          <img src={photoUrl(problem.image_path)} alt="" loading="lazy" className="h-64 w-full object-cover transition duration-700 ease-smooth group-hover:scale-[1.05]" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#102019] via-[#102019]/70 via-40% to-transparent to-75%" />
          <div className="absolute right-3 top-3 rounded-full bg-ink/85">{count}</div>
          <div className="absolute inset-x-0 bottom-0 px-5 pb-1 text-2xl [text-shadow:0_2px_12px_#000]">
            {topic}
            {title}
          </div>
        </div>
      ) : (
        <>
          <CategoryArt name={problem.category} className="pointer-events-none absolute -bottom-6 -right-6 size-36 opacity-[0.09]" />
          <div className="flex items-start justify-between gap-3">
            <span className="flex size-16 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--cat)_14%,transparent)] transition duration-300 ease-smooth group-hover:-rotate-3 group-hover:scale-105">
              <CategoryArt name={problem.category} className="size-11" />
            </span>
            {count}
          </div>
          <div className="mt-4 text-xl">
            {topic}
            {title}
          </div>
        </>
      )}
      <p className="relative mt-2 line-clamp-2 break-words text-sm text-muted">{plain(problem.description)}</p>
      <div className="relative mt-auto flex items-center gap-2 pt-5 text-xs text-muted">
        <Avatar name={problem.profiles?.username} path={problem.profiles?.avatar_path} frame={problem.profiles?.frame} className="size-7" />
        <span className="min-w-0 truncate font-semibold text-fg">@{problem.profiles?.username}</span>
        <TrustedBadge show={problem.profiles?.is_trusted} compact />
        <span className="ml-auto shrink-0">{formatDate(problem.created_at)}</span>
      </div>
    </Link>
    </ViewTransition>
  );
}
