import Link from "next/link";
import JoinInvite from "@/components/community/JoinInvite";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata = { title: "Invitation" };

export default async function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const valid = /^[A-Za-z0-9_-]{4,32}$/.test(code);
  const userId = await getUserId();
  const supabase = await createClient();
  const info = valid ? (await supabase.rpc("invite_info", { invite: code })).data : null;

  return (
    <div className="wrap !max-w-md py-12 text-center">
      {info?.valid ? (
        <JoinInvite code={code} info={info} signedIn={Boolean(userId)} />
      ) : (
        <div className="card">
          <h1 className="text-xl font-bold">Invite not valid</h1>
          <p className="mt-2 text-sm text-muted">It may have expired, been revoked or reached its limit. Ask for a new one.</p>
          <Link href="/servers" className="btn-primary mt-4">Browse communities</Link>
        </div>
      )}
    </div>
  );
}
