import Link from "next/link";
import { redirect } from "next/navigation";
import SettingsForm from "@/components/SettingsForm";
import { createClient, getUserId } from "@/lib/supabase/server";
import { photoUrl, PROFILE_BUCKET } from "@/lib/photos";

export const metadata = { title: "Edit profile" };

export default async function SettingsPage() {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/settings");
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles")
    .select("username, bio, avatar_path").eq("id", userId).single();
  if (error) throw new Error("Could not load your profile.");

  return (
    <div className="wrap !max-w-xl py-12">
      <h1 className="text-3xl font-black">Edit profile</h1>
      <SettingsForm initial={{
        username: data.username, bio: data.bio,
        avatar: data.avatar_path ? photoUrl(data.avatar_path, PROFILE_BUCKET) : undefined,
      }} />
      <Link href="/settings/appearance" className="btn-primary mt-4 w-full">Banner, theme and frames</Link>
      <Link href="/settings/privacy" className="btn-ghost mt-4 w-full">Privacy and blocked members</Link>
      <Link href="/update-password" className="btn-ghost mt-4 w-full">Change password</Link>
    </div>
  );
}
