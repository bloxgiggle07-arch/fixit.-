"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient, getUserId } from "@/lib/supabase/server";
import { CATEGORIES } from "@/lib/constants";
import { MAX_PHOTO_BYTES, PHOTO_BUCKET } from "@/lib/photos";
import type { FormState } from "./auth";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Uploads the chosen photo, if any, into the member's own folder. */
async function savePhoto(supabase: Client, userId: string, form: FormData) {
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return { path: null, error: "" };
  const head = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  if (!isJpeg || file.size > MAX_PHOTO_BYTES) return { path: null, error: "Please choose a different photo." };
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(PHOTO_BUCKET)
    .upload(path, file, { contentType: "image/jpeg", cacheControl: "31536000" });
  return error ? { path: null, error: "Could not upload the photo. Please try again." } : { path, error: "" };
}

async function removePhoto(supabase: Client, path: string | null | undefined) {
  if (path) await supabase.storage.from(PHOTO_BUCKET).remove([path]);
}

function readProblem(form: FormData) {
  const title = String(form.get("title") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const category = String(form.get("category") ?? "");
  const values = { title, description, category };
  let error = "";
  if (title.length < 10 || title.length > 120) error = "Title must be 10-120 characters.";
  else if (description.length < 20 || description.length > 5000) error = "Description must be 20-5000 characters.";
  else if (!(CATEGORIES as readonly string[]).includes(category)) error = "Choose a category.";
  return { values, error };
}

const failure = (message: string, fallback: string) =>
  message.includes("daily limit") ? "You have reached today's posting limit. Try again tomorrow." : fallback;

export async function createProblem(_: FormState, form: FormData): Promise<FormState> {
  const { values, error: invalid } = readProblem(form);
  const userId = await getUserId();
  if (!userId) return { error: "Please log in first.", values };
  if (invalid) return { error: invalid, values };

  const supabase = await createClient();
  const photo = await savePhoto(supabase, userId, form);
  if (photo.error) return { error: photo.error, values };
  const { data, error } = await supabase
    .from("problems")
    .insert({ ...values, image_path: photo.path })
    .select("id")
    .single();
  if (error) {
    await removePhoto(supabase, photo.path);
    return { error: failure(error.message, "Could not post your problem. Please try again."), values };
  }

  revalidatePath("/", "layout");
  redirect(`/problems/${data.id}`);
}

export async function addSolution(problemId: string, _: FormState, form: FormData): Promise<FormState> {
  const body = String(form.get("body") ?? "").trim();
  const values = { body };

  if (!(await getUserId())) return { error: "Please log in first.", values };
  if (body.length < 10 || body.length > 5000) return { error: "Solution must be 10-5000 characters.", values };

  const supabase = await createClient();
  const { error } = await supabase.from("solutions").insert({ problem_id: problemId, body });
  if (error) return { error: failure(error.message, "Could not post your solution. Please try again."), values };

  revalidatePath("/", "layout");
  return { message: "Solution posted." };
}

export async function updateProblem(id: string, _: FormState, form: FormData): Promise<FormState> {
  const { values, error: invalid } = readProblem(form);
  if (invalid) return { error: invalid, values };
  const userId = await getUserId();
  if (!userId) return { error: "Please log in first.", values };
  const supabase = await createClient();
  const { data: before } = await supabase.from("problems").select("image_path")
    .eq("id", id).eq("author_id", userId).maybeSingle();
  if (!before) return { error: "Could not save your changes.", values };

  const photo = await savePhoto(supabase, userId, form);
  if (photo.error) return { error: photo.error, values };
  const replace = photo.path !== null || form.get("remove_photo") === "on";
  const { data, error } = await supabase.from("problems")
    .update(replace ? { ...values, image_path: photo.path } : values).eq("id", id).select("id");
  if (error || !data.length) {
    await removePhoto(supabase, photo.path);
    return { error: "Could not save your changes.", values };
  }
  if (replace) await removePhoto(supabase, before.image_path);
  revalidatePath("/", "layout");
  redirect(`/problems/${id}`);
}

export async function deleteProblem(id: string): Promise<FormState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("problems").delete().eq("id", id).select("image_path");
  if (error || !data.length) return { error: "Could not delete. Problems answered by others are kept." };
  await removePhoto(supabase, data[0].image_path);
  revalidatePath("/", "layout");
  redirect("/problems");
}

export async function updateSolution(id: string, _: FormState, form: FormData): Promise<FormState> {
  const body = String(form.get("body") ?? "").trim();
  const values = { body };
  if (body.length < 10 || body.length > 5000) return { error: "Solution must be 10-5000 characters.", values };
  const supabase = await createClient();
  const { data, error } = await supabase.from("solutions").update({ body }).eq("id", id).select("id");
  if (error || !data.length) return { error: "Could not save your changes.", values };
  revalidatePath("/", "layout");
  return { message: "Saved.", values };
}

export async function deleteSolution(id: string): Promise<FormState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("solutions").delete().eq("id", id).select("id");
  if (error || !data.length) return { error: "Could not delete your solution." };
  revalidatePath("/", "layout");
  return {};
}

export async function setVote(solutionId: string, on: boolean): Promise<FormState> {
  if (!(await getUserId())) return { error: "Please log in first." };
  const supabase = await createClient();
  const { error } = on
    ? await supabase.from("votes").insert({ solution_id: solutionId })
    : await supabase.from("votes").delete().eq("solution_id", solutionId);
  // 23505 = already voted (double click): nothing to do.
  if (error && error.code !== "23505") return { error: "Could not save your vote." };
  revalidatePath("/", "layout");
  return {};
}

export async function acceptSolution(solutionId: string): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_solution", { target: solutionId });
  if (error) return { error: "Could not update the accepted solution." };
  revalidatePath("/", "layout");
  return {};
}

export async function reportProblem(problemId: string): Promise<FormState> {
  if (!(await getUserId())) return { error: "Please log in first." };
  const supabase = await createClient();
  const { error } = await supabase.from("reports").insert({ problem_id: problemId });
  // 23505 = this member already reported it.
  if (error && error.code !== "23505") return { error: "Could not send the report." };
  return { message: "Reported. Thank you." };
}

/** Only the owner's database policy allows this to remove anything. */
export async function dismissReports(problemId: string): Promise<FormState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("reports").delete().eq("problem_id", problemId).select("problem_id");
  if (error || !data.length) return { error: "Could not dismiss the report." };
  revalidatePath("/owner");
  return {};
}
