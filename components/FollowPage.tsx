import Link from "next/link";
import { notFound } from "next/navigation";
import ActionButton from "./ActionButton";
import FollowButton from "./FollowButton";
import MemberRow, { type Member } from "./MemberRow";
import { removeFollower } from "@/app/actions/follow";
import { createClient, getUserId } from "@/lib/supabase/server";

export default async function FollowPage({ username, kind, q, page }: {
  username: string; kind: "followers" | "following"; q?: string; page?: string;
}) {
  if (!/^[a-z0-9_]{3,20}$/.test(username)) notFound();
  const supabase = await createClient();
  const { data: user } = await supabase.from("profiles").select("id, username").eq("username", username).maybeSingle();
  if (!user) notFound();
  const search = typeof q === "string" ? q.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20) : "";
  const number = Math.max(1, Math.floor(Number(page)) || 1);
  const [viewer, access, list] = await Promise.all([
    getUserId(),
    supabase.rpc("profile_access", { who: user.id }),
    supabase.rpc("follow_list", { who: user.id, kind, search, skip: (number - 1) * 20 }),
  ]);
  if (access.error || list.error) throw new Error("Could not load this list.");
  const visible = access.data[`see_${kind}`] as boolean;
  const members = list.data as Member[];
  const mine = viewer === user.id;
  const href = (p: number) => `/u/${username}/${kind}?${new URLSearchParams({ ...(search && { q: search }), page: String(p) })}`;

  return (
    <div className="wrap !max-w-2xl py-8">
      <Link href={`/u/${username}`} className="text-sm text-gold">← @{username}</Link>
      <h1 className="mt-2 text-3xl font-black capitalize">{kind}</h1>
      <nav className="mt-4 flex gap-2">
        {(["followers", "following"] as const).map((k) => (
          <Link key={k} href={`/u/${username}/${k}`} aria-current={k === kind ? "page" : undefined}
            className={`chip !px-4 !py-2 capitalize ${k === kind ? "!border-gold !text-gold" : ""}`}>{access.data[k]} {k}</Link>
        ))}
      </nav>
      {!visible ? (
        <p className="card mt-6 text-muted">This list is private.</p>
      ) : (
        <>
          <form action={`/u/${username}/${kind}`} className="mt-5 flex gap-2">
            <input name="q" defaultValue={search} aria-label="Search this list" placeholder="Search usernames" className="field" />
            <button className="btn-primary">Search</button>
          </form>
          {members.length === 0 && <p className="card mt-5 text-muted">{search ? "No matches." : "Nobody here yet."}</p>}
          <div className="mt-4 space-y-3">
            {members.slice(0, 20).map((m) => (
              <MemberRow key={m.id} member={m}>
                {viewer && m.id !== viewer && <FollowButton userId={m.id} status={m.my_status} />}
                {mine && kind === "followers" && (
                  <ActionButton action={removeFollower.bind(null, m.id)} confirmText={`Remove @${m.username} as a follower?`}>Remove</ActionButton>
                )}
              </MemberRow>
            ))}
          </div>
          <div className="mt-6 flex justify-between">
            {number > 1 ? <Link href={href(number - 1)} className="btn-ghost">← Previous</Link> : <span />}
            {members.length > 20 && <Link href={href(number + 1)} className="btn-ghost">Next →</Link>}
          </div>
        </>
      )}
    </div>
  );
}
