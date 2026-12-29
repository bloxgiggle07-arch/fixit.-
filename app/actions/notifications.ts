"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./auth";

export async function openNotification(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").update({ read_at: new Date().toISOString() })
    .eq("id", id).select("type, problem_id, link, server_id, actor:profiles!notifications_actor_id_fkey(username)").maybeSingle();
  revalidatePath("/", "layout");
  if (!data) redirect("/notifications");
  // Only ever an address inside FIXIT, written by the database.
  if (data.link?.startsWith("/s/")) redirect(data.link);
  if (data.server_id) redirect(`/s/${data.server_id}`);
  if (data.problem_id) redirect(`/problems/${data.problem_id}`);
  const username = (data.actor as unknown as { username: string } | null)?.username;
  if (data.type === "follow_request") redirect("/settings/privacy");
  if (data.type === "level_up") redirect("/xp");
  if (data.type === "reward") redirect("/settings/appearance");
  redirect(username ? `/u/${username}` : "/notifications");
}

export async function markAllRead(): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  if (error) return { error: "Could not mark them as read." };
  revalidatePath("/", "layout");
  return {};
}
