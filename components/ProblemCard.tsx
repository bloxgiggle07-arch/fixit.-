import { ViewTransition } from "react";
import { plain } from "@/lib/plain";
import Link from "next/link";
import Avatar from "./Avatar";
import TrustedBadge from "./TrustedBadge";
import Icon from "./Icon";
import { formatDate, type Problem } from "@/lib/constants";
import { photoUrl } from "@/lib/photos";

export default function ProblemCard({ problem }: { problem: Problem }) {
  const answered = problem.solution_count > 0;
  return (
    <ViewTransition name={`problem-${problem.id}`} share="morph" default="none">
    <Link href={`/problems/${problem.id}`} className="card card-hover group relative flex min-w-0 flex-col overflow-hidden !p-5">
      <span aria-hidden className={`seam ${answered ? "seam-answered" : ""}`} />
      {problem.image_path && (
        <div className="-mx-5 -mt-5 mb-4 overflow-hidden">
          <img src={photoUrl(problem.image_path)} alt="" loading="lazy" className="h-44 w-full object-cover transition duration-500 ease-smooth group-hover:scale-[1.04]" />
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted"><Icon name={problem.category} className="size-4 text-brand" />{problem.category}</span>
        <span className={answered ? "chip-gold shrink-0" : "chip shrink-0"}>
          {problem.solution_count} {problem.solution_count === 1 ? "solution" : "solutions"}
        </span>
      </div>
      <h3 className="mt-3 break-words text-lg font-semibold transition group-hover:text-brand">{problem.title}</h3>
      <p className="mt-2 line-clamp-2 break-words text-sm text-muted">{plain(problem.description)}</p>
      <div className="mt-auto flex items-center gap-2 pt-5 text-xs text-muted">
        <Avatar name={problem.profiles?.username} path={problem.profiles?.avatar_path} frame={problem.profiles?.frame} className="size-7 text-xs" />
        <span className="min-w-0 truncate font-semibold text-fg">@{problem.profiles?.username}</span>
        <TrustedBadge show={problem.profiles?.is_trusted} compact />
        <span className="ml-auto shrink-0">{formatDate(problem.created_at)}</span>
      </div>
    </Link>
    </ViewTransition>
  );
}
