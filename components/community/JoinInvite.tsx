"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { db, friendly } from "@/lib/community";
import { Notice, ServerIcon } from "./ui";

type Info = { server_id: string; name: string; description: string; icon_path: string | null; member_count: number; approval: boolean };

export default function JoinInvite({ code, info, signedIn }: { code: string; info: Info; signedIn: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  return (
    <div className="card flex flex-col items-center">
      <p className="text-sm text-muted">You&apos;ve been invited to</p>
      <div className="mt-3"><ServerIcon name={info.name} path={info.icon_path} className="size-20 text-2xl" /></div>
      <h1 className="mt-3 break-words text-2xl font-black">{info.name}</h1>
      <p className="mt-1 break-words text-sm text-muted">{info.description}</p>
      <p className="mt-2 text-xs text-muted">{info.member_count} {info.member_count === 1 ? "member" : "members"}{info.approval && " · staff approve new members"}</p>
      {signedIn ? (
        <button type="button" disabled={busy} className="btn-primary mt-4 w-full" onClick={async () => {
          setBusy(true); setError("");
          const { data, error } = await db().rpc("join_server", { s: info.server_id, invite: code });
          if (error) { setError(friendly(error.message)); setBusy(false); }
          else if (data === "requested") setOk("Request sent. You'll be notified when staff approve it.");
          else router.push(`/s/${info.server_id}`);
        }}>Accept invite</button>
      ) : <Link href={`/login?next=/invite/${code}`} className="btn-primary mt-4 w-full">Log in to join</Link>}
      <Notice error={error} ok={ok} />
    </div>
  );
}
