"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient, getUserId } from "@/lib/supabase/server";
import { PROFILE_BUCKET } from "@/lib/photos";
import { ACCENTS } from "@/lib/constants";
import { removeImage, saveImage } from "@/lib/upload";
import type { FormState } from "./auth";

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const bio = String(form.get("bio") ?? "").replace(/\r\n/g, "\n").trim();
  const accent = String(form.get("accent") ?? "emerald");
  const values = { username, bio, accent };

  const userId = await getUserId();
  if (!userId) return { error: "Please log in first.", values };
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return { error: "Username: 3-20 letters, numbers or underscores.", values };
  if (bio.length > 300) return { error: "Bio can be up to 300 characters.", values };
  if (!(accent in ACCENTS)) return { error: "Choose a theme.", values };

  const supabase = await createClient();
  const { data: before } = await supabase.from("profiles").select("avatar_path, banner_path").eq("id", userId).single();
  if (!before) return { error: "Could not load your profile.", values };

  const changes: Record<string, string | null> = { username, bio, accent };
  const uploaded: string[] = [];
  const replaced: (string | null)[] = [];
  for (const kind of ["avatar", "banner"] as const) {
    const image = await saveImage(supabase, PROFILE_BUCKET, userId, form.get(kind));
    if (image.error) {
      for (const path of uploaded) await removeImage(supabase, PROFILE_BUCKET, path);
      return { error: image.error, values };
    }
    if (image.path) uploaded.push(image.path);
    if (image.path || form.get(`remove_${kind}`) === "on") {
      changes[`${kind}_path`] = image.path;
      replaced.push(before[`${kind}_path`]);
    }
  }

  const { data, error } = await supabase.from("profiles").update(changes).eq("id", userId).select("id");
  if (error || !data.length) {
    for (const path of uploaded) await removeImage(supabase, PROFILE_BUCKET, path);
    if (error?.code === "23505") return { error: "That username is taken.", values };
    if (error?.message.includes("reserved")) return { error: "That username is reserved.", values };
    return { error: "Could not save your profile.", values };
  }
  for (const path of replaced) await removeImage(supabase, PROFILE_BUCKET, path);

  revalidatePath("/", "layout");
  redirect(`/u/${username}`);
}
