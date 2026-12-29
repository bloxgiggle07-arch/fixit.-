import Link from "next/link";
import { ServerCard, type Found } from "@/components/community/Discover";
import { createClient, getUserId } from "@/lib/supabase/server";
import { CATEGORIES } from "@/lib/categories";

export const metadata = { title: "Communities" };

const SORTS = [["trending", "Trending"], ["popular", "Popular"], ["new", "New"], ["featured", "Featured"]];

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string; sort?: string }> }) {
  const p = await searchParams;
  const q = typeof p.q === "string" ? p.q.slice(0, 60) : "";
  const cat = CATEGORIES.includes(p.cat ?? "") ? p.cat! : "";
  const sort = SORTS.some(([s]) => s === p.sort) ? p.sort! : "trending";
  const userId = await getUserId();
  const supabase = await createClient();
  const [found, mine, owner] = await Promise.all([
    supabase.rpc("discover", { q, cat, sort }),
    userId ? supabase.from("server_members").select("servers(id, name, description, category, icon_path, banner_path, member_count, level, featured)").eq("user_id", userId).order("joined_at") : null,
    userId ? supabase.from("profiles").select("is_owner").eq("id", userId).maybeSingle() : null,
  ]);
  if (found.error) throw new Error("Could not load communities.");
  const yours = (mine?.data ?? []).map((r) => ({ ...(r.servers as unknown as Found), joined: true }));
  const href = (next: Record<string, string>) => `/servers?${new URLSearchParams({ q, cat, sort, ...next })}`;

  return (
    <div className="wrap py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black">Communities</h1>
        <Link href={userId ? "/servers/new" : "/login?next=/servers/new"} className="btn-primary">Create a server</Link>
      </div>
      {yours.length > 0 && (
        <section className="mt-6">
          <h2 className="text-lg font-bold">Your servers</h2>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{yours.map((s) => <ServerCard key={s.id} server={s} signedIn />)}</ul>
        </section>
      )}
      <section className="mt-8">
        <h2 className="text-lg font-bold">Discover</h2>
        <form action="/servers" className="mt-3 flex flex-wrap gap-2">
          <input type="hidden" name="sort" value={sort} />
          <input name="q" defaultValue={q} placeholder="Search public servers" aria-label="Search public servers" className="field min-w-0 flex-1" />
          <select name="cat" defaultValue={cat} aria-label="Category" className="field !w-auto capitalize">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button className="btn-primary">Search</button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {SORTS.map(([s, label]) => <Link key={s} href={href({ sort: s })} aria-current={sort === s ? "page" : undefined} className={`chip ${sort === s ? "!border-gold !bg-gold/20 !text-gold" : ""}`}>{label}</Link>)}
        </div>
        {found.data.length === 0 ? (
          <p className="card mt-5 text-muted">{q || cat ? "No servers match your search." : sort === "featured" ? "No featured servers yet." : "No public servers yet. Create the first one."}</p>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(found.data as Found[]).map((s) => <ServerCard key={s.id} server={s} signedIn={Boolean(userId)} siteOwner={Boolean(owner?.data?.is_owner)} />)}
          </ul>
        )}
      </section>
    </div>
  );
}
