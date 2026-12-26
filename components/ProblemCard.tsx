import Link from "next/link";
import Avatar from "./Avatar";
import TrustedBadge from "./TrustedBadge";
import Icon from "./Icon";
import { formatDate, type Problem } from "@/lib/constants";
import { photoUrl } from "@/lib/photos";

export default function ProblemCard({ problem }: { problem: Problem }) {
  return (
    <Link href={`/problems/${problem.id}`} className="card card-hover group flex min-w-0 flex-col !p-5">
      {problem.image_path && (
        <img src={photoUrl(problem.image_path)} alt="" loading="lazy" className="mb-4 h-40 w-full rounded-xl object-cover" />
      )}
      <span className="chip self-start"><Icon name={problem.category} className="size-3.5" />{problem.category}</span>
      <h3 className="mt-4 break-words text-lg font-extrabold transition group-hover:text-gold">{problem.title}</h3>
      <p className="mt-2 line-clamp-2 break-words text-sm text-muted">{problem.description}</p>
      <div className="mt-auto flex items-center gap-2 pt-5 text-xs text-muted">
        <Avatar name={problem.profiles?.username} path={problem.profiles?.avatar_path} frame={problem.profiles?.frame} className="size-6 text-xs" />
        <span className="min-w-0 truncate">@{problem.profiles?.username} · {formatDate(problem.created_at)}</span>
        <TrustedBadge show={problem.profiles?.is_trusted} compact />
        <span className="ml-auto shrink-0 font-bold text-brand">
          {problem.solution_count} {problem.solution_count === 1 ? "solution" : "solutions"}
        </span>
      </div>
    </Link>
  );
}
