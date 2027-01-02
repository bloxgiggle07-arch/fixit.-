"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIES } from "@/lib/constants";
import type { FormState } from "./auth";

// Topics are a personal preference, so they live on the account itself; no table is needed.
export async function saveTopics(_: FormState, form: FormData): Promise<FormState> {
  const topics = CATEGORIES.filter((c) => form.getAll("topic").includes(c));
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?next=/welcome");
  const { error } = await supabase.auth.updateUser({ data: { topics } });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { message: topics.length ? "Saved your topics." : "Cleared your topics." };
}
