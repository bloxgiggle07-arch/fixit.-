import Empty from "@/components/Empty";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import TrustedBadge from "@/components/TrustedBadge";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Trusted Helpers" };

export default async function HelpersPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("id, username, bio, reputation, avatar_path")
    .eq("is_trusted", true).order("reputation", { ascending: false }).limit(100);
  if (error) throw new Error("Could not load Trusted Helpers.");

  return (
    <div className="wrap py-10">
      <h1 className="page-title">Trusted Helpers</h1>
      <p className="mt-2 text-muted">Members the FIXIT owner has recognised for reliable, helpful answers.</p>
      {data.length === 0 && <Empty kind="trophy" className="mt-8">No Trusted Helpers yet.</Empty>}
      <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.map((u) => (
          <Link key={u.id} href={`/u/${u.username}`} className="card card-hover !p-5">
            <div className="flex items-center gap-3">
              <Avatar name={u.username} path={u.avatar_path} className="size-14 text-xl" />
              <span className="min-w-0">
                <b className="block truncate text-gold">@{u.username}</b>
                <span className="text-xs text-muted">{u.reputation} reputation</span>
              </span>
            </div>
            <p className="mt-3"><TrustedBadge show /></p>
            {u.bio && <p className="mt-2 line-clamp-3 break-words text-sm text-muted">{u.bio}</p>}
          </Link>
        ))}
      </div>
    </div>
  );
}
