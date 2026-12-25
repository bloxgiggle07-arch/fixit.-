import { redirect } from "next/navigation";
import { aiEnabled } from "@/lib/ai";
import ProblemForm from "@/components/ProblemForm";
import { getUserId } from "@/lib/supabase/server";

export const metadata = { title: "Post a problem" };

export default async function NewProblemPage() {
  if (!(await getUserId())) redirect("/login?next=/problems/new");
  return (
    <div className="wrap !max-w-2xl py-12">
      <h1 className="text-3xl font-black">Post a problem</h1>
      <ProblemForm ai={aiEnabled()} />
    </div>
  );
}
