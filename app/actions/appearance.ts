"use server";

import { revalidatePath } from "next/cache";
import { createClient, getUserId } from "@/lib/supabase/server";
import { PROFILE_BUCKET } from "@/lib/photos";
import { BANNERS, THEMES } from "@/lib/cosmetics";
import { removeImage } from "@/lib/upload";
import { readBanner } from "@/lib/images";
import type { FormState } from "./auth";

const between = (value: FormDataEntryValue | null, low: number, high: number, fallback: number) => {
  const n = Math.round(Number(value ?? fallback));
  return Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : fallback;
};

async function save(userId: string, changes: Record<string, unknown>) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").update(changes).eq("id", userId).select("id");
  if (error?.message.includes("locked")) return "You haven't unlocked that yet.";
  if (error?.message.includes("suspended")) return "Your account is suspended.";
  if (error || !data.length) return "Could not save.";
  revalidatePath("/", "layout");
  return "";
}

export async function saveBanner(_: FormState, form: FormData): Promise<FormState> {
  const userId = await getUserId();
  if (!userId) return { error: "Please log in first." };
  const supabase = await createClient();
  const { data: before } = await supabase.from("profiles").select("banner_path").eq("id", userId).single();
  if (!before) return { error: "Could not load your profile." };

  const choice = String(form.get("source") ?? "keep");
  const preset = String(form.get("preset") ?? "");
  const changes: Record<string, unknown> = {
    banner_x: between(form.get("x"), 0, 100, 50),
    banner_y: between(form.get("y"), 0, 100, 50),
    banner_zoom: between(form.get("zoom"), 100, 300, 100),
    banner_effects: form.get("effects") === "on",
  };

  let uploaded = "";
  if (choice === "upload") {
    const image = await readBanner(form.get("file"));
    if ("error" in image) return { error: image.error };
    uploaded = `${userId}/${crypto.randomUUID()}.${image.ext}`;
    const { error } = await supabase.storage.from(PROFILE_BUCKET)
      .upload(uploaded, image.data, { contentType: image.type, cacheControl: "31536000" });
    if (error) return { error: "Could not upload the banner. You can change pictures 10 times a day." };
    changes.banner_path = uploaded;
    changes.banner_preset = null;
  } else if (choice === "preset") {
    if (!(preset in BANNERS)) return { error: "Choose a design." };
    changes.banner_path = null;
    changes.banner_preset = preset;
  } else if (choice === "reset") {
    Object.assign(changes, { banner_path: null, banner_preset: null, banner_x: 50, banner_y: 50, banner_zoom: 100, banner_effects: true });
  }

  const problem = await save(userId, changes);
  if (problem) {
    await removeImage(supabase, PROFILE_BUCKET, uploaded);
    return { error: problem };
  }
  if ("banner_path" in changes && before.banner_path !== changes.banner_path) await removeImage(supabase, PROFILE_BUCKET, before.banner_path);
  return { message: choice === "reset" ? "Banner reset." : "Banner saved." };
}

export async function saveLook(_: FormState, form: FormData): Promise<FormState> {
  const userId = await getUserId();
  if (!userId) return { error: "Please log in first." };
  const theme = String(form.get("theme") ?? "");
  const accent = String(form.get("accent") ?? "").toLowerCase();
  if (!(theme in THEMES)) return { error: "Choose a theme." };
  if (form.get("custom") === "on" && !/^#[0-9a-f]{6}$/.test(accent)) return { error: "Choose a colour." };
  const favourites = form.getAll("favourite").map(String);
  if (favourites.length > 6) return { error: "Showcase up to 6 items." };
  const problem = await save(userId, {
    theme,
    custom_accent: form.get("custom") === "on" ? accent : null,
    frame: String(form.get("frame") ?? "") || null,
    card_frame: String(form.get("card_frame") ?? "") || null,
    decoration: String(form.get("decoration") ?? "") || null,
    favourites,
  });
  return problem ? { error: problem } : { message: "Your look is saved." };
}
