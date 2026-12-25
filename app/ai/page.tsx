import Link from "next/link";
import AiChat from "@/components/AiChat";
import { aiEnabled } from "@/lib/ai";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata = { title: "FIXIT AI" };

export default async function AiPage({ searchParams }: { searchParams: Promise<{ problem?: string }> }) {
  const { problem: id } = await searchParams;
  const userId = await getUserId();
  let problem: { id: string; title: string } | undefined;
  if (typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)) {
    const supabase = await createClient();
    const { data } = await supabase.from("problems").select("id, title").eq("id", id).maybeSingle();
    problem = data ?? undefined;
  }

  return (
    <div className="wrap !max-w-2xl py-8">
      <h1 className="text-3xl font-black">FIXIT AI</h1>
      <p className="mt-2 text-muted">Understand a problem, get ideas, and write it up clearly.</p>
      {problem && (
        <p className="mt-4 break-words text-sm">
          About: <Link href={`/problems/${problem.id}`} className="font-bold text-brand hover:underline">{problem.title}</Link>
        </p>
      )}
      {!aiEnabled() ? (
        <div className="card mt-6 text-center">
          <p className="font-bold text-gold">FIXIT AI is coming soon</p>
          <p className="mt-2 text-sm text-muted">It is not switched on yet. In the meantime the community can help you.</p>
          <Link href="/problems/new" className="btn-primary mt-4">Ask the community</Link>
        </div>
      ) : !userId ? (
        <div className="card mt-6 text-center">
          <p className="text-muted">Log in to chat with FIXIT AI.</p>
          <Link href="/login?next=/ai" className="btn-primary mt-4">Log in</Link>
        </div>
      ) : (
        <AiChat problem={problem} />
      )}
    </div>
  );
}
