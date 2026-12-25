import { NextResponse, type NextRequest } from "next/server";
import { createClient, getUserId } from "@/lib/supabase/server";
import { aiEnabled, askAi, type ChatMessage } from "@/lib/ai";

export const maxDuration = 60;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
  // Only accept requests made by this website itself.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return fail("Not allowed.", 403);
  if (!aiEnabled()) return fail("FIXIT AI is not switched on yet.", 503);
  if (!(await getUserId())) return fail("Please log in first.", 401);

  const body = await request.json().catch(() => null);
  const improve = body?.mode === "improve";
  let messages: ChatMessage[];

  if (improve) {
    const title = String(body.title ?? "").slice(0, 120).trim();
    const description = String(body.description ?? "").slice(0, 3000).trim();
    if (description.length < 10) return fail("Write a few words about the problem first.", 400);
    messages = [{ role: "user", text:
      `Rewrite this problem post so others can solve it: a clear title (10-120 characters) and a well organised description (20-2000 characters). Keep the writer's language and facts. Do not invent details and do not add solutions.\n\nTitle: ${title || "(none)"}\nDescription: ${description}` }];
  } else {
    messages = (Array.isArray(body?.messages) ? body.messages : []).slice(-10)
      .map((m: ChatMessage) => ({ role: m?.role === "model" ? "model" : "user", text: String(m?.text ?? "").slice(0, 3000) }))
      .filter((m: ChatMessage) => m.text.trim());
    if (!messages.length || messages.at(-1)!.role !== "user") return fail("Type a question first.", 400);
  }

  const supabase = await createClient();
  if (!improve && typeof body.problemId === "string" && /^[0-9a-f-]{36}$/i.test(body.problemId)) {
    const { data } = await supabase.from("problems").select("title, description").eq("id", body.problemId).maybeSingle();
    if (data) messages.unshift({ role: "user", text: `I am asking about this problem posted on FIXIT:\n"""\n${data.title}\n${data.description}\n"""` });
  }

  const { data: allowed, error } = await supabase.rpc("use_ai");
  if (error) return fail("FIXIT AI is unavailable right now.", 500);
  if (!allowed) return fail("Today's AI limit is reached. Please come back tomorrow.", 429);

  try {
    const text = await askAi(messages, improve);
    if (!improve) return NextResponse.json({ text });
    const draft = JSON.parse(text);
    return NextResponse.json({ title: String(draft.title).slice(0, 120), description: String(draft.description).slice(0, 5000) });
  } catch (e) {
    return fail((e as Error).message === "busy"
      ? "FIXIT AI is busy. Try again in a minute." : "FIXIT AI could not answer. Please try again.", 502);
  }
}
