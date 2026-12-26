"use server";

import { revalidatePath } from "next/cache";
import { createClient, getUserId } from "@/lib/supabase/server";
import { PRIVACY_FIELDS } from "@/lib/privacy";
import type { FormState } from "./auth";

export async function savePrivacy(_: FormState, form: FormData): Promise<FormState> {
  const userId = await getUserId();
  if (!userId) return { error: "Please log in first." };
  const changes: Record<string, string | boolean> = { private: form.get("private") === "on" };
  for (const field of PRIVACY_FIELDS) {
    const value = String(form.get(field.name));
    if (!field.options.some(([v]) => v === value)) return { error: "Please choose an option for every setting." };
    changes[field.name] = value;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("privacy_settings").update(changes).eq("user_id", userId).select("user_id");
  if (error || !data.length) return { error: "Could not save your privacy settings." };
  revalidatePath("/", "layout");
  return { message: "Privacy settings saved." };
}
