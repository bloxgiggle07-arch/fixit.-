"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { assetUrl, db, friendly } from "@/lib/community";
import { Notice, ServerIcon } from "./ui";

export type Found = {
  id: string; name: string; description: string; category: string; icon_path: string | null; banner_path: string | null;
  member_count: number; level: number; featured: boolean; joined?: boolean;
};

export function ServerCard({ server, signedIn, siteOwner }: { server: Found; signedIn: boolean; siteOwner?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asked, setAsked] = useState(false);

  async function join() {
    if (!signedIn) return router.push("/login?next=/servers");
    setBusy(true); setError("");
    const { data, error } = await db().rpc("join_server", { s: server.id });
    if (error) setError(friendly(error.message));
    else if (data === "requested") setAsked(true);
    else return router.push(`/s/${server.id}`);
    setBusy(false);
  }

  return (
    <li className={`card card-hover flex flex-col overflow-hidden !p-0 ${server.level >= 3 || server.featured ? "!border-gold/60" : ""}`}>
      <div className="h-20 bg-gradient-to-br from-emerald-800 to-emerald-950 bg-cover bg-center"
        style={server.banner_path ? { backgroundImage: `url(${assetUrl(server.banner_path)})` } : undefined} />
      <div className="flex flex-1 flex-col px-4 pb-4">
        <div className="-mt-6"><ServerIcon name={server.name} path={server.icon_path} className="size-14 text-lg ring-4 ring-panel" /></div>
        <h3 className="mt-2 break-words font-bold">{server.name} {server.featured && <span title="Featured">⭐</span>}</h3>
        <p className="line-clamp-2 flex-1 break-words text-sm text-muted">{server.description || "No description yet."}</p>
        <p className="mt-2 text-xs capitalize text-muted">{server.member_count} {server.member_count === 1 ? "member" : "members"} · {server.category} · level {server.level}</p>
        <div className="mt-3 flex gap-2">
          {server.joined ? <Link href={`/s/${server.id}`} className="btn-ghost flex-1 !py-2">Open</Link>
            : <button type="button" onClick={join} disabled={busy || asked} className="btn-primary flex-1 !py-2">{asked ? "Request sent" : "Join"}</button>}
          {siteOwner && (
            <button type="button" className="btn-ghost !py-2" onClick={async () => { await db().rpc("feature_server", { s: server.id, on_: !server.featured }); router.refresh(); }}>
              {server.featured ? "Unfeature" : "Feature"}
            </button>
          )}
        </div>
        <Notice error={error} />
      </div>
    </li>
  );
}
