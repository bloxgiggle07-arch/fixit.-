import { notFound, redirect } from "next/navigation";
import { aiEnabled } from "@/lib/ai";
import ProblemForm from "@/components/ProblemForm";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata = { title: "Edit problem" };

export default async function EditProblemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const userId = await getUserId();
  if (!userId) redirect(`/login?next=/problems/${id}/edit`);

  const supabase = await createClient();
  const { data } = await supabase.from("problems").select("title, description, category, image_path")
    .eq("id", id).eq("author_id", userId).maybeSingle();
  if (!data) notFound();

  return (
    <div className="wrap !max-w-2xl py-12">
      <h1 className="text-3xl font-black">Edit problem</h1>
      <ProblemForm id={id} initial={data} ai={aiEnabled()} />
    </div>
  );
}
