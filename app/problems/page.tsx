import { catStyle } from "@/lib/categories";
import Empty from "@/components/Empty";
import Link from "next/link";
import ProblemCard from "@/components/ProblemCard";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIES, PROBLEM_FIELDS, type Problem } from "@/lib/constants";

export const metadata = { title: "Problems" };
const PAGE_SIZE = 12;

export default async function ProblemsPage({ searchParams }: {
  searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0, 100).trim() : "";
  const category = CATEGORIES.find((c) => c === params.category);
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);

  const supabase = await createClient();
  let query = supabase.from("problems").select(PROBLEM_FIELDS)
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE); // one extra row tells us if there is a next page
  if (q) query = query.ilike("title", `%${q.replace(/[\\%_]/g, "\\$&")}%`);
  if (category) query = query.eq("category", category);
  const { data, error } = await query;
  const rows = (data ?? []) as unknown as Problem[];

  const href = (p: number) =>
    `/problems?${new URLSearchParams({ ...(q && { q }), ...(category && { category }), page: String(p) })}`;

  return (
    <div className="wrap py-8 sm:py-12">
      <h1 className="page-title">Problems</h1>
      <form key={`${q}|${category ?? ""}`} action="/problems" className="card mt-6 flex flex-col gap-3 !p-3 sm:flex-row">
        <input name="q" defaultValue={q} placeholder="Search titles…" aria-label="Search" className="field" />
        <select name="category" defaultValue={category ?? ""} aria-label="Category" className="field sm:!w-48">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button className="btn-primary">Search</button>
      </form>

      <nav aria-label="Categories" className="tabs mt-4">
        <Link href="/problems" aria-current={!category ? "page" : undefined} className="tab">All</Link>
        {CATEGORIES.map((c) => (
          <Link key={c} href={`/problems?category=${c}`} aria-current={category === c ? "page" : undefined} style={catStyle(c)} className="tab inline-flex items-center gap-2 aria-[current=page]:!text-[var(--cat)]">
            <span aria-hidden className="size-2 rounded-full bg-[var(--cat)]" />{c}
          </Link>
        ))}
      </nav>

      {error ? (
        <p className="card mt-8 text-red-400">Could not load problems. Please try again.</p>
      ) : rows.length === 0 ? (
        <Empty kind="search" className="mt-8">
          <p>Nothing found.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Link href="/problems" className="btn-ghost">Show all</Link>
            <Link href="/problems/new" className="btn-primary">Post a problem</Link>
          </div>
        </Empty>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rows.slice(0, PAGE_SIZE).map((p) => <ProblemCard key={p.id} problem={p} />)}
        </div>
      )}

      <div className="mt-8 flex justify-between">
        {page > 1 ? <Link href={href(page - 1)} className="btn-ghost">← Newer</Link> : <span />}
        {rows.length > PAGE_SIZE && <Link href={href(page + 1)} className="btn-ghost">Older →</Link>}
      </div>
    </div>
  );
}
