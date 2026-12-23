import { redirect } from "next/navigation";
import PasswordForm from "@/components/PasswordForms";
import { getUserId } from "@/lib/supabase/server";

export const metadata = { title: "New password" };

export default async function UpdatePasswordPage() {
  if (!(await getUserId())) redirect("/forgot-password");
  return (
    <div className="wrap !max-w-md py-16">
      <h1 className="text-3xl font-black">Choose a new password</h1>
      <PasswordForm mode="update" />
    </div>
  );
}
