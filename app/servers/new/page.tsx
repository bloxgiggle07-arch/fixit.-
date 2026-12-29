import { redirect } from "next/navigation";
import CreateServer from "@/components/community/CreateServer";
import { getUserId } from "@/lib/supabase/server";

export const metadata = { title: "Create a server" };

export default async function NewServerPage() {
  if (!(await getUserId())) redirect("/login?next=/servers/new");
  return <CreateServer />;
}
