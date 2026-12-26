import Link from "next/link";
import { redirect } from "next/navigation";
import BannerEditor from "@/components/BannerEditor";
import LookForm from "@/components/LookForm";
import { createClient, getUserId } from "@/lib/supabase/server";
import { COLLECTIBLE_FIELDS, THEMES, type Collectible } from "@/lib/cosmetics";

export const metadata = { title: "Customise profile" };

export default async function AppearancePage() {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/settings/appearance");
  const supabase = await createClient();
  const [me, catalogue, owned, badges] = await Promise.all([
    supabase.from("profiles")
      .select("username, avatar_path, xp, level, theme, custom_accent, frame, card_frame, decoration, favourites, banner_path, banner_preset, banner_x, banner_y, banner_zoom, banner_effects, is_owner")
      .eq("id", userId).single(),
    supabase.from("collectibles").select(COLLECTIBLE_FIELDS).order("sort"),
    supabase.from("user_collectibles").select("item_id").eq("user_id", userId),
    supabase.from("achievements").select("badge").eq("user_id", userId),
  ]);
  if (me.error || catalogue.error) throw new Error("Could not load your profile.");
  const p = me.data;

  return (
    <div className="wrap !max-w-2xl py-8">
      <Link href={`/u/${p.username}`} className="text-sm text-gold">← My profile</Link>
      <h1 className="mt-2 text-3xl font-black">Customise</h1>
      <BannerEditor initial={{ banner_path: p.banner_path, banner_preset: p.banner_preset, banner_x: p.banner_x, banner_y: p.banner_y, banner_zoom: p.banner_zoom, banner_effects: p.banner_effects }} />
      <LookForm
        initial={{ theme: p.theme, custom_accent: p.custom_accent, frame: p.frame, card_frame: p.card_frame, decoration: p.decoration, favourites: p.favourites }}
        items={catalogue.data as Collectible[]}
        owned={(owned.data ?? []).map((o) => o.item_id)}
        badges={p.is_owner ? Object.values(THEMES).flatMap((t) => ("needs" in t ? [t.needs] : [])) : (badges.data ?? []).map((b) => b.badge)}
        user={{ username: p.username, avatar_path: p.avatar_path, xp: p.xp, level: p.level }} />
    </div>
  );
}
