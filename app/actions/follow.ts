"use server";

import { revalidatePath } from "next/cache";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { FormState } from "./auth";

// The database functions check who is calling, blocks, privacy and suspension.
async function run(fn: "follow" | "unfollow" | "accept_follow" | "remove_follower", target: string): Promise<FormState> {
  if (!(await getUserId())) return { error: "Please log in first." };
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, { target });
  if (error) {
    return { error: error.message.includes("limit") ? "Too many follows today. Try again tomorrow." : "That isn't allowed." };
  }
  revalidatePath("/", "layout");
  return {};
}

export async function follow(id: string) { return run("follow", id); }
export async function unfollow(id: string) { return run("unfollow", id); }
export async function acceptFollow(id: string) { return run("accept_follow", id); }
export async function removeFollower(id: string) { return run("remove_follower", id); }
