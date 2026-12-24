import Link from "next/link";
import { CATEGORY_ICONS, formatDate, type Problem } from "@/lib/constants";
import { photoUrl } from "@/lib/photos";

export default function ProblemCard({ problem }: { problem: Problem }) {
  return (
    <Link
      href={`/problems/${problem.id}`}
      className="card group flex min-w-0 flex-col transition duration-300 hover:-translate-y-1 hover:border-brand/60 hover:shadow-xl hover:shadow-brand/10"
    >
      {problem.image_path && (
        <img src={photoUrl(problem.image_path)} alt="" loading="lazy" className="mb-4 h-40 w-full rounded-xl object-cover" />
      )}
      <span className="self-start rounded-full bg-brand/15 px-3 py-1 text-xs font-semibold text-violet-300">
        {CATEGORY_ICONS[problem.category]} {problem.category}
      </span>
      <h3 className="mt-4 break-words text-lg font-bold group-hover:text-violet-300">{problem.title}</h3>
      <p className="mt-2 line-clamp-2 break-words text-sm text-muted">{problem.description}</p>
      <p className="mt-auto pt-5 text-xs text-muted">
        @{problem.profiles?.username} · {formatDate(problem.created_at)} · {problem.solution_count}{" "}
        {problem.solution_count === 1 ? "solution" : "solutions"}
      </p>
    </Link>
  );
}
