import { notFound, redirect } from "next/navigation";
import ServerApp from "@/components/community/ServerApp";
import { getUserId } from "@/lib/supabase/server";

export const metadata = { title: "Server" };

export default async function ServerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const me = await getUserId();
  if (!me) redirect(`/login?next=/s/${id}`);
  return <ServerApp key={id} id={id} me={me} />;
}
