import { notFound } from "next/navigation";
import { createClient, getUserId } from "@/lib/supabase/server";

/** Every owner page calls this on the server. The database checks the role again for each action. */
export async function requireOwner() {
  if (!(await getUserId())) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_owner");
  if (data !== true) notFound();
  return supabase;
}
