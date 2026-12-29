import { notFound, redirect } from "next/navigation";
import Settings from "@/components/community/Settings";
import { getUserId } from "@/lib/supabase/server";

export const metadata = { title: "Server settings" };

export default async function ServerSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const me = await getUserId();
  if (!me) redirect(`/login?next=/s/${id}/settings`);
  return <Settings id={id} me={me} />;
}
