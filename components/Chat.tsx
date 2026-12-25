"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatTime } from "@/lib/time";
import Icon from "./Icon";

export type Message = { id: string; sender_id: string; recipient_id: string; body: string; created_at: string };

const merge = (old: Message[], next: Message[]) =>
  [...new Map([...old, ...next].map((m) => [m.id, m])).values()].sort((a, b) => a.created_at.localeCompare(b.created_at));

export default function Chat({ me, other, initial, canSend }: { me: string; other: string; initial: Message[]; canSend: boolean }) {
  const [messages, setMessages] = useState(initial);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);
  // Row security in the database only ever returns this member's own messages.
  const [supabase] = useState(createClient);

  const markRead = useCallback(async () => {
    const { data } = await supabase.from("messages").update({ read_at: new Date().toISOString() })
      .eq("recipient_id", me).eq("sender_id", other).is("read_at", null).select("id");
    if (data?.length) window.dispatchEvent(new Event("fixit:read"));
  }, [supabase, me, other]);

  const load = useCallback(async () => {
    const { data } = await supabase.from("messages").select("id, sender_id, recipient_id, body, created_at")
      .eq("sender_id", other).eq("recipient_id", me).order("created_at", { ascending: false }).limit(30);
    if (!data) return;
    setMessages((old) => (data.every((m) => old.some((o) => o.id === m.id)) ? old : merge(old, data)));
    if (document.visibilityState === "visible") markRead();
  }, [supabase, me, other, markRead]);

  useEffect(() => {
    markRead();
    const channel = supabase.channel(`chat:${me}:${other}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `recipient_id=eq.${me}` }, load)
      .subscribe();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), 4000);
    return () => { clearInterval(timer); supabase.removeChannel(channel); };
  }, [supabase, me, other, load, markRead]);

  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [messages]);

  async function send() {
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    setError("");
    const { data, error } = await supabase.from("messages").insert({ recipient_id: other, body })
      .select("id, sender_id, recipient_id, body, created_at").single();
    setBusy(false);
    if (error) {
      setError(error.message.includes("slow down") ? "You're sending too fast. Wait a moment." : "Message not sent.");
      return;
    }
    setDraft("");
    setMessages((old) => merge(old, [data]));
  }

  return (
    <div className="card mt-3 !p-3">
      <div ref={box} aria-live="polite" className="flex h-[52dvh] flex-col gap-2 overflow-y-auto overscroll-contain pr-1">
        <div className="mt-auto" />
        {messages.length === 0 && <p className="py-10 text-center text-sm text-muted">Say hello. Only the two of you can read this chat.</p>}
        {messages.map((m) => {
          const mine = m.sender_id === me;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : ""}`}>
              <div className={`animate-rise max-w-[82%] rounded-2xl px-4 py-2 text-sm ${mine ? "rounded-br-sm bg-emerald-700/70" : "rounded-bl-sm border border-gold/30 bg-ink/70"}`}>
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className="mt-1 text-right text-[10px] text-emerald-100/60">{formatTime(m.created_at)}</p>
              </div>
            </div>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
      {canSend ? (
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="mt-3 flex items-end gap-2">
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={1} maxLength={2000}
            aria-label="Message" placeholder="Write a message…" className="field resize-none" />
          <button disabled={busy || !draft.trim()} aria-label="Send" className="btn-primary !p-3.5"><Icon name="send" /></button>
        </form>
      ) : (
        <p className="mt-3 text-center text-sm text-muted">You can&apos;t send messages in this chat.</p>
      )}
    </div>
  );
}
