import Link from "next/link";
import { redirect } from "next/navigation";
import ProblemForm from "@/components/ProblemForm";
import { getUserId } from "@/lib/supabase/server";

export const metadata = { title: "Post a problem" };

export default async function NewProblemPage() {
  if (!(await getUserId())) redirect("/login?next=/problems/new");
  return (
    <div className="wrap !max-w-2xl py-12">
      <h1 className="page-title">Post a problem</h1>
      <ProblemForm />
      <p className="mt-4 text-center text-sm text-muted">Posts must follow the <Link href="/rules" className="link">community rules</Link>.</p>
    </div>
  );
}
