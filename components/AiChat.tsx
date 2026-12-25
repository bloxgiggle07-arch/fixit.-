"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

type Message = { role: "user" | "model"; text: string };

export default function AiChat({ problem }: { problem?: { id: string; title: string } }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { if (messages.length) end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, busy]);

  const ideas = problem
    ? ["Suggest solutions", "Help me understand this problem", "What should I check first?"]
    : ["My phone battery drains fast", "Help me plan study time", "Help me describe my problem clearly"];

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const next: Message[] = [...messages, { role: "user", text: question }];
    setMessages(next);
    setDraft("");
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: next, problemId: problem?.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setMessages([...next, { role: "model", text: data.text }]);
    } catch (e) {
      setMessages(messages);
      setDraft(question);
      setError(e instanceof TypeError ? "Could not reach FIXIT AI. Check your connection." : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card mt-6 !p-4 sm:!p-6">
      <div className="space-y-4" aria-live="polite">
        {messages.length === 0 && (
          <div className="py-6 text-center">
            <img src="/logo.svg" alt="" className="mx-auto size-16 drop-shadow-[0_0_24px_rgba(52,211,153,0.8)]" />
            <p className="mt-4 text-muted">What shall we fix?</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {ideas.map((idea) => (
                <button key={idea} type="button" onClick={() => send(idea)} className="chip cursor-pointer !py-2 transition hover:border-gold active:scale-95">{idea}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`animate-rise flex ${m.role === "user" ? "justify-end" : ""}`}>
            <p className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-relaxed ${m.role === "user" ? "rounded-br-sm bg-emerald-700/60" : "rounded-bl-sm border border-gold/30 bg-ink/70"}`}>{m.text}</p>
          </div>
        ))}
        {busy && (
          <p role="status" aria-label="FIXIT AI is thinking" className="flex w-fit gap-1.5 rounded-2xl border border-gold/30 px-4 py-4">
            {[0, 150, 300].map((delay) => <span key={delay} style={{ animationDelay: `${delay}ms` }} className="size-2 animate-bounce rounded-full bg-brand" />)}
          </p>
        )}
        <div ref={end} className="scroll-mb-40" />
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
      <form onSubmit={(e) => { e.preventDefault(); send(draft); }} className="mt-4 flex items-end gap-2">
        <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} maxLength={2000}
          aria-label="Message FIXIT AI" placeholder="Describe your problem…" className="field resize-none" />
        <button disabled={busy || !draft.trim()} aria-label="Send" className="btn-primary !p-4"><Icon name="send" /></button>
      </form>
      <p className="mt-3 text-center text-xs text-muted">Messages are sent to Google Gemini. Don&apos;t share private details. AI can be wrong.</p>
    </div>
  );
}
