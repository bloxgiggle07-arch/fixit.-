"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { checkFile, DM_FIELDS, EMOJI, friendly, upload, type Attachment } from "@/lib/dm";
import { formatTime } from "@/lib/time";
import Confirm from "./Confirm";
import Files from "./DmFiles";
import Icon from "./Icon";

export type Message = {
  id: string; sender_id: string; recipient_id: string; body: string; created_at: string; read_at: string | null;
  reply_to: string | null; attachments: Attachment[]; edited_at: string | null; deleted_at: string | null;
};
type Reaction = { message_id: string; user_id: string; emoji: string };

export default function Chat({ me, other, initial, canSend }: { me: string; other: string; initial: Message[]; canSend: boolean }) {
  const [messages, setMessages] = useState(initial);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [online, setOnline] = useState<boolean | null>(null);
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [selected, setSelected] = useState("");
  const [removing, setRemoving] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const count = useRef(0);
  // Row security in the database only ever returns this member's own messages.
  const [supabase] = useState(createClient);

  const load = useCallback(async () => {
    const { data } = await supabase.from("messages").select(DM_FIELDS)
      .or(`and(sender_id.eq.${me},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${me})`)
      .order("created_at", { ascending: false }).limit(100);
    if (!data) return;
    const list = (data as Message[]).reverse();
    setMessages(list);
    const [r, seen] = await Promise.all([
      list.length ? supabase.from("dm_reactions").select("message_id, user_id, emoji").in("message_id", list.map((m) => m.id)) : { data: [] },
      // Returns nothing if this member hides their online status.
      supabase.from("presence").select("last_seen").eq("user_id", other).maybeSingle(),
    ]);
    setReactions((r.data ?? []) as Reaction[]);
    setOnline(seen.data ? Date.now() - Date.parse(seen.data.last_seen) < 180_000 : null);
    if (document.visibilityState === "visible" && list.some((m) => m.recipient_id === me && !m.read_at)) {
      const { data: read } = await supabase.from("messages").update({ read_at: new Date().toISOString() })
        .eq("recipient_id", me).eq("sender_id", other).is("read_at", null).select("id");
      if (read?.length) window.dispatchEvent(new Event("fixit:read"));
    }
  }, [supabase, me, other]);

  useEffect(() => {
    load();
    const channel = supabase.channel(`chat:${me}:${other}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `recipient_id=eq.${me}` }, load)
      .subscribe();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), 4000);
    return () => { clearInterval(timer); supabase.removeChannel(channel); };
  }, [supabase, me, other, load]);

  useEffect(() => {
    if (messages.length !== count.current) box.current?.scrollTo({ top: box.current.scrollHeight });
    count.current = messages.length;
  }, [messages]);

  async function run(call: PromiseLike<{ error: { message: string } | null }>) {
    setError("");
    const { error } = await call;
    if (error) setError(friendly(error.message));
    await load();
    return !error;
  }

  async function send() {
    const body = draft.trim();
    if (busy || (!body && !files.length && !editing)) return;
    setBusy(true);
    setError("");
    try {
      if (editing) {
        const { error } = await supabase.rpc("edit_dm", { m: editing.id, new_body: body });
        if (error) throw new Error(error.message);
      } else {
        const attachments: Attachment[] = [];
        for (const file of files) attachments.push(await upload("dm-files", `${me}/${other}`, file, setProgress));
        const { error } = await supabase.from("messages").insert({ recipient_id: other, body, reply_to: replyTo?.id ?? null, attachments });
        if (error) throw new Error(error.message);
      }
      setDraft(""); setFiles([]); setReplyTo(null); setEditing(null);
      await load();
    } catch (e) {
      setError(friendly((e as Error).message));
    }
    setProgress(null);
    setBusy(false);
  }

  const action = "cursor-pointer rounded-full border border-line bg-panel px-3 py-1.5 text-xs font-bold transition hover:border-brand/60 active:scale-95";

  return (
    <div className="card mt-3 !p-3">
      {online !== null && <p className="mb-1 text-xs text-muted"><span className={`mr-1 inline-block size-2 rounded-full ${online ? "bg-emerald-400" : "bg-slate-500"}`} />{online ? "Online" : "Offline"}</p>}
      <div ref={box} aria-live="polite" className="flex h-[50dvh] flex-col gap-2 overflow-y-auto overscroll-contain pr-1">
        <div className="mt-auto" />
        {messages.length === 0 && <p className="py-10 text-center text-sm text-muted">Say hello. Only the two of you can read this chat.</p>}
        {messages.map((m) => {
          const mine = m.sender_id === me;
          const original = messages.find((x) => x.id === m.reply_to);
          const mineAndTheirs = reactions.filter((r) => r.message_id === m.id);
          return (
            <div key={m.id} id={`m-${m.id}`} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
              <div onClick={() => setSelected(selected === m.id ? "" : m.id)}
                className={`animate-rise max-w-[82%] rounded-3xl px-4 py-2.5 text-sm ${mine ? "rounded-br-md bg-gradient-to-br from-[#147a58] to-[#0f5e45]" : "rounded-bl-md border border-line bg-panel"}`}>
                {m.reply_to && (
                  <button type="button" onClick={(e) => { e.stopPropagation(); document.getElementById(`m-${m.reply_to}`)?.scrollIntoView({ block: "center" }); }}
                    className="mb-1 block max-w-full cursor-pointer truncate border-l-2 border-gold pl-2 text-left text-xs text-emerald-100/70">
                    {original ? (original.deleted_at ? "Message deleted" : original.body || "Attachment") : "Earlier message"}
                  </button>
                )}
                {m.deleted_at ? <p className="italic opacity-60">Message deleted</p> : (
                  <>
                    {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                    {m.attachments.length > 0 && <Files bucket="dm-files" files={m.attachments} />}
                  </>
                )}
                <p className="mt-1 text-right text-[10px] text-emerald-100/60">{m.edited_at && !m.deleted_at && "edited · "}{formatTime(m.created_at)}</p>
              </div>
              {mineAndTheirs.length > 0 && (
                <div className="mt-0.5 flex gap-1">
                  {[...new Set(mineAndTheirs.map((r) => r.emoji))].map((emoji) => {
                    const users = mineAndTheirs.filter((r) => r.emoji === emoji);
                    return <span key={emoji} title={users.map((u) => (u.user_id === me ? "You" : "Them")).join(", ")} className="rounded-full border border-line bg-ink/70 px-2 text-sm">{emoji} {users.length}</span>;
                  })}
                </div>
              )}
              {selected === m.id && !m.deleted_at && (
                <div className="mt-1 flex max-w-full flex-wrap gap-1">
                  {EMOJI.slice(0, 6).map((emoji) => {
                    const on = mineAndTheirs.some((r) => r.emoji === emoji && r.user_id === me);
                    return <button key={emoji} type="button" aria-label={`React ${emoji}`} aria-pressed={on} className={action}
                      onClick={() => { setSelected(""); run(on ? supabase.from("dm_reactions").delete().eq("message_id", m.id).eq("user_id", me).eq("emoji", emoji) : supabase.from("dm_reactions").insert({ message_id: m.id, emoji })); }}>{emoji}</button>;
                  })}
                  {canSend && <button type="button" className={action} onClick={() => { setReplyTo(m); setEditing(null); setSelected(""); }}>Reply</button>}
                  {mine && <button type="button" className={action} onClick={() => { setEditing(m); setDraft(m.body); setReplyTo(null); setSelected(""); }}>Edit</button>}
                  {mine && <button type="button" className={`${action} text-red-300`} onClick={() => setRemoving(m.id)}>Delete</button>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {removing && <Confirm text="Delete this message?" onClose={() => setRemoving("")} onYes={() => run(supabase.rpc("delete_dm", { m: removing }))} />}
      {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
      {canSend ? (
        <>
          {(replyTo || editing) && (
            <p className="mt-2 flex gap-2 text-xs text-muted">
              <span className="min-w-0 flex-1 truncate">{editing ? "Editing your message" : `Replying to: ${replyTo!.body || "attachment"}`}</span>
              <button type="button" className="cursor-pointer text-gold" onClick={() => { setReplyTo(null); if (editing) setDraft(""); setEditing(null); }}>Cancel</button>
            </p>
          )}
          {files.length > 0 && <p className="mt-2 break-words text-xs text-muted">{files.map((f) => f.name).join(", ")} <button type="button" className="cursor-pointer text-gold" onClick={() => setFiles([])}>Remove</button></p>}
          {progress !== null && <progress value={progress} max={100} aria-label="Upload progress" className="h-1.5 w-full accent-emerald-400" />}
          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="mt-3 flex items-end gap-2">
            {!editing && (
              <label className="flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition hover:bg-white/5 hover:text-brand" title="Attach files">
                <Icon name="clip" /><input type="file" multiple className="sr-only" aria-label="Attach files" onChange={(e) => {
                  const next = Array.from(e.target.files ?? []).slice(0, 4);
                  const bad = next.map(checkFile).find(Boolean);
                  setError(bad ?? "");
                  if (!bad) setFiles(next);
                  e.target.value = "";
                }} />
              </label>
            )}
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={1} maxLength={2000}
              aria-label="Message" placeholder="Write a message…" className="field resize-none" />
            <button disabled={busy || (!draft.trim() && !files.length)} aria-label="Send" className="btn-primary !size-12 shrink-0 !p-0"><Icon name="send" /></button>
          </form>
        </>
      ) : (
        <p className="mt-3 text-center text-sm text-muted">You can&apos;t send messages in this chat.</p>
      )}
    </div>
  );
}
