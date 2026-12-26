"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./auth";

// Server actions can be called by anyone, so none of these trusts the caller:
// each database function refuses unless the signed-in user is the owner.
async function run(fn: string, args: Record<string, unknown>): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) return { error: "That action was not allowed." };
  revalidatePath("/", "layout");
  return {};
}

export async function setTrusted(userId: string, value: boolean) {
  return run("set_trusted", { target: userId, value });
}
export async function setSuspended(userId: string, value: boolean) {
  return run("set_suspended", { target: userId, value, why: "" });
}
export async function resolveReport(id: string) {
  return run("resolve_report", { report: id });
}
export async function setExcluded(userId: string, value: boolean) {
  return run("set_excluded", { target: userId, value });
}
export async function voidWinner(week: string, userId: string, value: boolean) {
  return run("void_winner", { week, target: userId, value });
}
export async function grantFrame(userId: string, _: FormState, form: FormData): Promise<FormState> {
  const item = String(form.get("item") ?? "");
  const value = form.get("remove") !== "on";
  const result = await run("grant_collectible", { target: userId, item, value });
  return result.error ? result : { message: value ? "Frame granted." : "Frame removed." };
}
export async function setWeek(_: FormState, form: FormData): Promise<FormState> {
  const title = String(form.get("title") ?? "").trim();
  const prize = String(form.get("prize") ?? "").trim();
  const values = { title, prize };
  if (title.length < 3 || title.length > 80 || prize.length > 200) return { error: "Title: 3-80 characters. Reward: up to 200.", values };
  const result = await run("set_week", { new_title: title, new_prize: prize });
  return result.error ? { ...result, values } : { message: "Saved.", values };
}
