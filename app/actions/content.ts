"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient, getUserId } from "@/lib/supabase/server";
import { CATEGORIES } from "@/lib/constants";
import type { FormState } from "./auth";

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
  if (!(await getUserId())) return { error: "Please log in first.", values };
  if (invalid) return { error: invalid, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("problems")
    .insert(values)
    .select("id")
    .single();
  if (error) return { error: failure(error.message, "Could not post your problem. Please try again."), values };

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
  const supabase = await createClient();
  const { data, error } = await supabase.from("problems").update(values).eq("id", id).select("id");
  if (error || !data.length) return { error: "Could not save your changes.", values };
  revalidatePath("/", "layout");
  redirect(`/problems/${id}`);
}

export async function deleteProblem(id: string): Promise<FormState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("problems").delete().eq("id", id).select("id");
  if (error || !data.length) return { error: "Could not delete. Problems answered by others are kept." };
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
