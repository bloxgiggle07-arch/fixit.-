"use server";

import { revalidatePath } from "next/cache";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { RARITY } from "@/lib/cosmetics";

export type ChestState = { error?: string; prize?: { id: string; kind: string; name: string; rarity: keyof typeof RARITY } };

export async function openChest(): Promise<ChestState> {
  if (!(await getUserId())) return { error: "Please log in first." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("open_chest");
  if (error?.message.includes("no chests")) return { error: "No chests to open yet." };
  if (error?.message.includes("nothing left")) return { error: "You already have every chest item." };
  if (error) return { error: "Could not open the chest." };
  revalidatePath("/", "layout");
  return { prize: data };
}
