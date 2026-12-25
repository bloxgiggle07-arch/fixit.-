"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./auth";

export async function openNotification(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").update({ read_at: new Date().toISOString() })
    .eq("id", id).select("problem_id").maybeSingle();
  revalidatePath("/", "layout");
  redirect(data ? `/problems/${data.problem_id}` : "/notifications");
}

export async function markAllRead(): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  if (error) return { error: "Could not mark them as read." };
  revalidatePath("/", "layout");
  return {};
}
