"use server";

import { revalidatePath } from "next/cache";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { FormState } from "./auth";

export async function setBlock(userId: string, on: boolean): Promise<FormState> {
  if (!(await getUserId())) return { error: "Please log in first." };
  const supabase = await createClient();
  const { error } = on
    ? await supabase.from("blocks").insert({ blocked_id: userId })
    : await supabase.from("blocks").delete().eq("blocked_id", userId);
  if (error && error.code !== "23505") return { error: "Could not update the block." };
  revalidatePath("/", "layout");
  return {};
}

export async function reportUser(userId: string, _: FormState, form: FormData): Promise<FormState> {
  const reason = String(form.get("reason") ?? "").trim();
  if (reason.length < 3 || reason.length > 500) return { error: "Tell us what happened (3-500 characters).", values: { reason } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_user", { target: userId, why: reason, share: form.get("share") === "on" });
  if (error?.code === "23505") return { message: "You already have a report open about this member." };
  if (error) return { error: "Could not send the report.", values: { reason } };
  return { message: "Report sent to the site owner. Thank you." };
}
