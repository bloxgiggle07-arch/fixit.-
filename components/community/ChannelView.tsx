"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import { assetUrl, checkFile, db, EMOJI, friendly, P, upload, type Attachment, type Channel, type Emoji, type Member, type Role } from "@/lib/community";
import { formatTime } from "@/lib/time";
import { Files, Loading, Modal, Notice } from "./ui";

type Msg = {
  id: string; channel_id: string; thread_id: string | null; author_id: string | null; kind: string; body: string;
  reply_to: string | null; attachments: Attachment[]; sticker_id: string | null; created_at: string;
  edited_at: string | null; deleted_at: string | null;
  profiles: { username: string; avatar_path: string | null; frame: string | null } | null;
};
type Reaction = { message_id: string; user_id: string; emoji: string };
type Poll = { id: string; message_id: string; question: string; options: string[]; multiple: boolean; closes_at: string | null };
type Vote = { poll_id: string; user_id: string; choice: number };
export type Thread = { id: string; channel_id: string; root_id: string; name: string; closed: boolean; reply_count: number; last_reply_at: string; created_by: string | null };

const FIELDS = "id, channel_id, thread_id, author_id, kind, body, reply_to, attachments, sticker_id, created_at, edited_at, deleted_at, profiles!channel_messages_author_id_fkey(username, avatar_path, frame)";

export default function ChannelView({ me, serverId, channel, thread, perms, members, roles, emojis, unread, openThread, focus }: {
  me: string; serverId: string; channel: Channel; thread: Thread | null; perms: number; members: Member[]; roles: Role[];
  emojis: Emoji[]; unread: Set<string>; openThread: (t: Thread | null) => void; focus?: string;
}) {
  const [messages, setMessages] = useState<Msg[] | null>(null);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [extra, setExtra] = useState<Record<string, Msg>>({});
  const [limit, setLimit] = useState(50);
  const [selected, setSelected] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<Msg | null>(null);
  const [editing, setEditing] = useState<Msg | null>(null);
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const [picker, setPicker] = useState<"emoji" | "sticker" | null>(null);
  const [modal, setModal] = useState<{ kind: "poll" } | { kind: "react" | "who" | "report" | "thread"; msg: Msg } | null>(null);
  const [highlight, setHighlight] = useState(focus ?? "");
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const threadId = thread?.id ?? null;
  const has = (bit: number) => (perms & bit) !== 0;
  const canSend = thread ? !thread.closed && (has(P.send) || channel.type === "announcement") : has(P.send);
  const byId = useMemo(() => new Map(members.map((m) => [m.user_id, m])), [members]);

  const load = useCallback(async () => {
    const supabase = db();
    let query = supabase.from("channel_messages").select(FIELDS).eq("channel_id", channel.id)
      .order("created_at", { ascending: false }).limit(limit);
    query = threadId ? query.eq("thread_id", threadId) : query.is("thread_id", null);
    const [{ data, error }, t] = await Promise.all([query, supabase.from("threads").select("*").eq("channel_id", channel.id)]);
    if (error) { setError(friendly(error.message)); return; }
    const list = (data as unknown as Msg[]).reverse();
    const ids = list.map((m) => m.id);
    const pollIds = list.filter((m) => m.kind === "poll").map((m) => m.id);
    const [r, p] = await Promise.all([
      ids.length ? supabase.from("reactions").select("message_id, user_id, emoji").in("message_id", ids).order("created_at") : { data: [] },
      pollIds.length ? supabase.from("polls").select("*").in("message_id", pollIds) : { data: [] },
    ]);
    const v = p.data?.length ? await supabase.from("poll_votes").select("poll_id, user_id, choice").in("poll_id", p.data.map((x) => x.id)) : { data: [] };
    setMessages(list);
    setReactions((r.data ?? []) as Reaction[]);
    setPolls((p.data ?? []) as Poll[]);
    setVotes((v.data ?? []) as Vote[]);
    setThreads((t.data ?? []) as Thread[]);
    if (document.visibilityState === "visible") supabase.rpc("mark_read", { target: threadId ?? channel.id }).then();
  }, [channel.id, threadId, limit]);

  useEffect(() => {
    const supabase = db();
    load();
    const live = supabase.channel(`room:${channel.id}:${threadId ?? ""}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "channel_messages", filter: `channel_id=eq.${channel.id}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "reactions" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "poll_votes", filter: `channel_id=eq.${channel.id}` }, load)
      .subscribe();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), 4000);
    return () => { clearInterval(timer); supabase.removeChannel(live); };
  }, [channel.id, threadId, load]);

  // Originals of replies (and the thread's first message) that are older than what is on screen.
  useEffect(() => {
    if (!messages) return;
    const shown = new Set(messages.map((m) => m.id));
    const missing = [...messages.map((m) => m.reply_to), thread?.root_id].filter((id): id is string => Boolean(id) && !shown.has(id!) && !extra[id!]);
    if (!missing.length) return;
    db().from("channel_messages").select(FIELDS).in("id", missing).then(({ data }) => {
      if (data?.length) setExtra((old) => ({ ...old, ...Object.fromEntries((data as unknown as Msg[]).map((m) => [m.id, m])) }));
    });
  }, [messages, thread?.root_id, extra]);

  useEffect(() => {
    if (stick.current && !highlight) box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [messages, highlight]);

  useEffect(() => {
    if (!highlight || !messages) return;
    const node = document.getElementById(`m-${highlight}`);
    if (!node) return;
    node.scrollIntoView({ block: "center" });
    const timer = setTimeout(() => setHighlight(""), 2500);
    return () => clearTimeout(timer);
  }, [highlight, messages]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  function jump(id: string) {
    stick.current = false;
    if (messages?.some((m) => m.id === id)) setHighlight(id);
    else if (limit < 500) { setLimit(500); setHighlight(id); }
  }

  async function run(call: PromiseLike<{ error: { message: string } | null }>) {
    setError("");
    const { error } = await call;
    if (error) setError(friendly(error.message));
    await load();
    return !error;
  }

  async function send(sticker?: string) {
    const body = sticker ? "" : draft.trim();
    if (busy || wait > 0 || (!sticker && !body && !files.length)) return;
    setBusy(true);
    setError("");
    if (editing) {
      if (await run(db().rpc("edit_message", { m: editing.id, new_body: body }))) { setEditing(null); setDraft(""); }
      setBusy(false);
      return;
    }
    let attachments: Attachment[] = [];
    try {
      for (const [i, file] of (sticker ? [] : files).entries()) {
        attachments = [...attachments, await upload("server-files", `${serverId}/${channel.id}/${me}`, file,
          (pct) => setProgress(Math.round((i * 100 + pct) / files.length)))];
      }
      const { error } = await db().from("channel_messages").insert({
        server_id: serverId, channel_id: channel.id, thread_id: threadId, body, reply_to: replyTo?.id ?? null,
        attachments, sticker_id: sticker ?? null,
      });
      if (error) {
        const slow = /slowmode:(\d+)/.exec(error.message);
        if (slow) setWait(Number(slow[1]));
        throw new Error(error.message);
      }
      if (!sticker) { setDraft(""); setFiles([]); }
      setReplyTo(null);
      setPicker(null);
      stick.current = true;
      if (channel.slowmode && !has(P.manageMessages | P.manageChannel)) setWait(channel.slowmode);
      await load();
    } catch (e) {
      setError(friendly((e as Error).message));
    }
    setProgress(null);
    setBusy(false);
  }

  function chooseFiles(list: FileList | null) {
    const next = [...files, ...Array.from(list ?? [])].slice(0, 4);
    const bad = next.map(checkFile).find(Boolean);
    setError(bad ?? "");
    if (!bad) setFiles(next);
  }

  const color = (id: string | null) => {
    const mine = byId.get(id ?? "")?.role_ids ?? [];
    return roles.filter((r) => mine.includes(r.id)).sort((a, b) => b.position - a.position)[0];
  };

  function rich(text: string): ReactNode[] {
    return text.split(/(https?:\/\/[^\s<]+|@[A-Za-z0-9_]{3,20}|:[a-z0-9_]{2,24}:)/g).map((part, i) => {
      if (/^https?:\/\//.test(part)) return <a key={i} href={part} target="_blank" rel="noreferrer nofollow ugc" className="break-all text-brand underline">{part}</a>;
      if (part.startsWith("@") && members.some((m) => m.username.toLowerCase() === part.slice(1).toLowerCase()))
        return <b key={i} className="rounded bg-brand/15 px-1 text-emerald-200">{part}</b>;
      const custom = /^:(.+):$/.exec(part) && emojis.find((e) => e.kind === "emoji" && e.name === part.slice(1, -1));
      if (custom) return <img key={i} src={assetUrl(custom.path)} alt={part} title={part} className="inline size-6 align-text-bottom" />;
      return part;
    });
  }

  const emojiView = (key: string) => {
    if (!key.startsWith("c:")) return key;
    const e = emojis.find((x) => x.id === key.slice(2));
    return e ? <img src={assetUrl(e.path)} alt={`:${e.name}:`} className="inline size-5" /> : "❔";
  };

  function row(m: Msg, pinnedRoot = false) {
    const role = color(m.author_id);
    const name = m.profiles?.username ?? "deleted";
    const original = m.reply_to ? messages?.find((x) => x.id === m.reply_to) ?? extra[m.reply_to] : null;
    const mine = m.author_id === me;
    const groups = new Map<string, string[]>();
    reactions.filter((r) => r.message_id === m.id).forEach((r) => groups.set(r.emoji, [...(groups.get(r.emoji) ?? []), r.user_id]));
    const poll = polls.find((p) => p.message_id === m.id);
    const started = threads.find((t) => t.root_id === m.id);
    const sticker = m.sticker_id ? emojis.find((e) => e.id === m.sticker_id) : null;
    const action = "cursor-pointer rounded-lg border border-gold/25 px-2.5 py-1.5 text-xs font-bold hover:border-brand hover:text-brand";

    if (m.kind === "welcome") {
      return (
        <div key={m.id} id={`m-${m.id}`} className="animate-rise mx-3 my-2 rounded-xl border border-gold/25 bg-emerald-950/40 px-4 py-2 text-sm">
          👋 {rich(m.body)} <span className="text-[10px] text-muted">{formatTime(m.created_at)}</span>
        </div>
      );
    }
    return (
      <div key={m.id} id={`m-${m.id}`}
        className={`flex gap-3 px-3 py-2 transition ${highlight === m.id ? "bg-gold/15" : selected === m.id ? "bg-emerald-950/60" : "hover:bg-emerald-950/30"} ${channel.type === "announcement" && !threadId ? "my-2 border-l-2 border-gold bg-gold/5" : ""}`}>
        <Avatar name={name} path={m.profiles?.avatar_path} frame={m.profiles?.frame} className="size-9" />
        <div className="min-w-0 flex-1">
          {m.reply_to && (
            <button type="button" onClick={() => jump(m.reply_to!)} className="block max-w-full cursor-pointer truncate text-left text-xs text-muted hover:text-gold">
              ↪ {original ? <><b>@{original.profiles?.username ?? "deleted"}</b> {original.deleted_at ? "message deleted" : original.body || "attachment"}</> : "earlier message"}
            </button>
          )}
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <b style={{ color: role?.color ?? "#e8c36a" }}>{name}</b>
            {role && role.kind !== "member" && <span className="rounded-full border px-1.5 text-[10px] font-bold" style={{ color: role.color, borderColor: `${role.color}80` }}>{role.name}</span>}
            <span className="text-[10px] text-muted">{formatTime(m.created_at)}</span>
            {m.edited_at && !m.deleted_at && <span className="text-[10px] text-muted">(edited)</span>}
          </p>
          <div onClick={() => setSelected(selected === m.id ? null : m.id)}>
            {m.deleted_at ? <p className="text-sm italic text-muted">Message deleted</p> : (
              <>
                {m.kind !== "poll" && m.body && <p className="whitespace-pre-wrap break-words text-sm">{rich(m.body)}</p>}
                {sticker && <img src={assetUrl(sticker.path)} alt={sticker.name} className="size-32 object-contain" />}
                {m.attachments.length > 0 && <Files bucket="server-files" files={m.attachments} />}
              </>
            )}
          </div>
          {poll && (
            <div className="mt-1 max-w-sm rounded-xl border border-gold/30 bg-ink/50 p-3">
              <p className="font-bold">📊 {poll.question}</p>
              <p className="text-xs text-muted">{poll.multiple ? "Choose any" : "Choose one"}{poll.closes_at && ` · ${new Date(poll.closes_at) < new Date() ? "closed" : `closes ${formatTime(poll.closes_at)}`}`}</p>
              {poll.options.map((option, i) => {
                const all = votes.filter((v) => v.poll_id === poll.id);
                const count = all.filter((v) => v.choice === i).length;
                const chosen = all.some((v) => v.choice === i && v.user_id === me);
                const pct = all.length ? Math.round((count / all.length) * 100) : 0;
                return (
                  <button key={i} type="button" disabled={Boolean(poll.closes_at && new Date(poll.closes_at) < new Date())}
                    onClick={() => run(db().rpc("vote_poll", { p: poll.id, choice: i }))} aria-pressed={chosen}
                    className={`relative mt-2 flex w-full cursor-pointer justify-between gap-2 overflow-hidden rounded-lg border px-3 py-2 text-left text-sm ${chosen ? "border-brand" : "border-line"}`}>
                    <span aria-hidden className="absolute inset-y-0 left-0 bg-brand/20" style={{ width: `${pct}%` }} />
                    <span className="relative break-words">{chosen && "✓ "}{option}</span>
                    <span className="relative shrink-0 text-muted">{count} · {pct}%</span>
                  </button>
                );
              })}
            </div>
          )}
          {groups.size > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {[...groups].map(([emoji, users]) => {
                const on = users.includes(me);
                return (
                  <button key={emoji} type="button" aria-pressed={on}
                    title={users.map((u) => byId.get(u)?.username ?? "someone").join(", ")}
                    onClick={() => run(db().rpc("react", { m: m.id, p_emoji: emoji, on_: !on }))}
                    className={`flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-sm ${on ? "border-brand bg-brand/20" : "border-line bg-ink/50"}`}>
                    {emojiView(emoji)} <span className="text-xs">{users.length}</span>
                  </button>
                );
              })}
            </div>
          )}
          {started && !threadId && (
            <button type="button" onClick={() => openThread(started)} className="mt-1 flex cursor-pointer items-center gap-2 text-xs font-bold text-brand hover:underline">
              🧵 {started.name} · {started.reply_count} {started.reply_count === 1 ? "reply" : "replies"}{started.closed && " · closed"}
              {unread.has(started.id) && <span aria-label="Unread" className="size-2 rounded-full bg-brand" />}
            </button>
          )}
          {!m.deleted_at && selected === m.id && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {has(P.react) && <button type="button" className={action} onClick={() => setModal({ kind: "react", msg: m })}>😊 React</button>}
              {canSend && !pinnedRoot && <button type="button" className={action} onClick={() => { setReplyTo(m); setEditing(null); setSelected(null); }}>Reply</button>}
              {!threadId && (started || has(P.threads)) && <button type="button" className={action} onClick={() => started ? openThread(started) : setModal({ kind: "thread", msg: m })}>Thread</button>}
              {groups.size > 0 && <button type="button" className={action} onClick={() => setModal({ kind: "who", msg: m })}>Who reacted</button>}
              {m.body && <button type="button" className={action} onClick={() => { navigator.clipboard?.writeText(m.body); setSelected(null); }}>Copy</button>}
              {mine && m.kind === "user" && <button type="button" className={action} onClick={() => { setEditing(m); setDraft(m.body); setReplyTo(null); setSelected(null); }}>Edit</button>}
              {(mine || has(P.manageMessages)) && <button type="button" className={`${action} text-red-300`} onClick={() => confirm("Delete this message?") && run(db().rpc("delete_message", { m: m.id }))}>Delete</button>}
              {!mine && <button type="button" className={action} onClick={() => setModal({ kind: "report", msg: m })}>Report</button>}
            </div>
          )}
        </div>
      </div>
    );
  }

  const root = thread ? messages?.find((m) => m.id === thread.root_id) ?? extra[thread.root_id] : null;
  const stickers = emojis.filter((e) => e.kind === "sticker");

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {thread && (
        <div className="flex items-center gap-2 border-b border-gold/20 px-3 py-2 text-sm">
          <button type="button" onClick={() => openThread(null)} className="cursor-pointer px-2 py-1 text-gold">←</button>
          <b className="min-w-0 flex-1 truncate">🧵 {thread.name}</b>
          {(thread.created_by === me || has(P.manageMessages | P.manageChannel)) && (
            <button type="button" className="btn-ghost !px-3 !py-1.5"
              onClick={async () => { if (await run(db().rpc("close_thread", { t: thread.id, close_: !thread.closed }))) openThread({ ...thread, closed: !thread.closed }); }}>
              {thread.closed ? "Reopen" : "Close"}
            </button>
          )}
        </div>
      )}
      <div ref={box} aria-live="polite" className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain py-2"
        onScroll={(e) => { const b = e.currentTarget; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 80; }}>
        <div className="mt-auto" />
        {messages === null ? <Loading /> : (
          <>
            {messages.length >= limit && limit < 500 && <button type="button" onClick={() => { stick.current = false; setLimit(limit + 50); }} className="btn-ghost mx-auto !py-1.5">Load older</button>}
            {root && <div className="mb-2 border-b border-gold/20 pb-2">{row(root, true)}</div>}
            {messages.length === 0 && <p className="px-4 py-10 text-center text-sm text-muted">{thread ? "No replies yet." : `This is the start of #${channel.name}.${channel.description ? ` ${channel.description}` : ""}`}</p>}
            {messages.map((m) => row(m))}
          </>
        )}
      </div>

      <div className="border-t border-gold/20 p-2">
        <Notice error={error} />
        {(replyTo || editing) && (
          <p className="mb-1 flex items-center gap-2 text-xs text-muted">
            <span className="min-w-0 flex-1 truncate">{editing ? "Editing your message" : `Replying to @${replyTo!.profiles?.username}: ${replyTo!.body || "attachment"}`}</span>
            <button type="button" onClick={() => { setReplyTo(null); if (editing) setDraft(""); setEditing(null); }} className="cursor-pointer px-2 py-1 text-gold">Cancel</button>
          </p>
        )}
        {files.length > 0 && (
          <ul className="mb-2 flex flex-wrap gap-2">
            {files.map((f, i) => (
              <li key={i} className="chip max-w-full">
                <span className="truncate">{f.name}</span>
                <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, x) => x !== i))} className="cursor-pointer">×</button>
              </li>
            ))}
          </ul>
        )}
        {progress !== null && files.length > 0 && <progress value={progress} max={100} aria-label="Upload progress" className="mb-1 h-1.5 w-full accent-emerald-400" />}
        {picker && (
          <div className="mb-2 max-h-40 overflow-y-auto rounded-xl border border-gold/25 bg-ink p-2">
            {picker === "emoji" ? (
              <div className="flex flex-wrap gap-1">
                {EMOJI.map((e) => <button key={e} type="button" onClick={() => setDraft((d) => d + e)} className="cursor-pointer rounded p-1.5 text-xl hover:bg-emerald-900">{e}</button>)}
                {emojis.filter((e) => e.kind === "emoji").map((e) => (
                  <button key={e.id} type="button" title={`:${e.name}:`} onClick={() => setDraft((d) => `${d}:${e.name}: `)} className="cursor-pointer rounded p-1.5 hover:bg-emerald-900">
                    <img src={assetUrl(e.path)} alt={e.name} className="size-7" />
                  </button>
                ))}
              </div>
            ) : stickers.length === 0 ? <p className="p-2 text-sm text-muted">No stickers in this server yet.</p> : (
              [...new Set(stickers.map((s) => s.collection))].map((group) => (
                <div key={group}>
                  <p className="text-xs font-bold text-muted">{group || "Stickers"}</p>
                  <div className="flex flex-wrap gap-2">
                    {stickers.filter((s) => s.collection === group).map((s) => (
                      <button key={s.id} type="button" title={s.name} onClick={() => send(s.id)} className="cursor-pointer rounded-lg p-1 hover:bg-emerald-900">
                        <img src={assetUrl(s.path)} alt={s.name} className="size-16 object-contain" />
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
        {canSend || editing ? (
          <form onSubmit={(e) => { e.preventDefault(); send(); }}>
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={1} maxLength={4000} aria-label="Message"
              placeholder={wait > 0 ? `Slow mode: ${wait}s` : thread ? "Reply in thread…" : `Message #${channel.name}`}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && window.innerWidth > 768) { e.preventDefault(); send(); } }}
              className="field resize-none !py-2.5" />
            <div className="mt-1.5 flex items-center gap-1">
              {has(P.attach) && !editing && (
                <label className="cursor-pointer rounded-lg px-3 py-2 text-lg hover:bg-emerald-900" title="Attach files">
                  📎<input type="file" multiple className="sr-only" aria-label="Attach files" onChange={(e) => { chooseFiles(e.target.files); e.target.value = ""; }} />
                </label>
              )}
              <button type="button" aria-label="Emoji" onClick={() => setPicker(picker === "emoji" ? null : "emoji")} className="cursor-pointer rounded-lg px-3 py-2 text-lg hover:bg-emerald-900">😊</button>
              {!editing && <button type="button" aria-label="Stickers" onClick={() => setPicker(picker === "sticker" ? null : "sticker")} className="cursor-pointer rounded-lg px-3 py-2 text-lg hover:bg-emerald-900">🏷️</button>}
              {!editing && !thread && <button type="button" aria-label="Create poll" onClick={() => setModal({ kind: "poll" })} className="cursor-pointer rounded-lg px-3 py-2 text-lg hover:bg-emerald-900">📊</button>}
              {channel.slowmode > 0 && <span className="text-xs text-muted">Slow mode {channel.slowmode}s</span>}
              <button disabled={busy || wait > 0 || (!draft.trim() && !files.length)} aria-label="Send" className="btn-primary ml-auto !px-5 !py-2">
                {wait > 0 ? `${wait}s` : <Icon name="send" />}
              </button>
            </div>
          </form>
        ) : (
          <p className="py-2 text-center text-sm text-muted">
            {thread?.closed ? "This thread is closed." : channel.type === "announcement" ? "Only staff can post announcements." : "You can't send messages here."}
          </p>
        )}
      </div>

      {modal?.kind === "react" && (
        <Modal title="Add a reaction" onClose={() => setModal(null)}>
          <div className="flex flex-wrap gap-1">
            {[...EMOJI, ...emojis.filter((e) => e.kind === "emoji").map((e) => `c:${e.id}`)].map((e) => (
              <button key={e} type="button" className="cursor-pointer rounded-lg p-2 text-2xl hover:bg-emerald-900"
                onClick={() => { run(db().rpc("react", { m: modal.msg.id, p_emoji: e, on_: true })); setModal(null); setSelected(null); }}>{emojiView(e)}</button>
            ))}
          </div>
        </Modal>
      )}
      {modal?.kind === "who" && (
        <Modal title="Reactions" onClose={() => setModal(null)}>
          <ul className="space-y-2 text-sm">
            {reactions.filter((r) => r.message_id === modal.msg.id).map((r) => (
              <li key={r.user_id + r.emoji} className="flex items-center gap-3">{emojiView(r.emoji)} @{byId.get(r.user_id)?.username ?? "someone"}</li>
            ))}
          </ul>
        </Modal>
      )}
      {(modal?.kind === "report" || modal?.kind === "thread") && (
        <Modal title={modal.kind === "report" ? "Report message" : "Start a thread"} onClose={() => setModal(null)}>
          <form onSubmit={async (e) => {
            e.preventDefault();
            const text = String(new FormData(e.currentTarget).get("text"));
            if (modal.kind === "report") {
              if (await run(db().rpc("report_in_server", { s: serverId, why: text, msg: modal.msg.id }))) { setModal(null); setSelected(null); alert("Report sent to the server's staff."); }
              else setModal(null);
            } else {
              const { data, error } = await db().rpc("start_thread", { m: modal.msg.id, p_name: text });
              setModal(null);
              if (error) return setError(friendly(error.message));
              const t = await db().from("threads").select("*").eq("id", data).single();
              if (t.data) openThread(t.data as Thread);
            }
          }}>
            <input name="text" required autoFocus minLength={modal.kind === "report" ? 3 : 1} maxLength={modal.kind === "report" ? 500 : 60}
              defaultValue={modal.kind === "thread" ? modal.msg.body.slice(0, 40) : ""} placeholder={modal.kind === "report" ? "What's wrong?" : "Thread name"} aria-label={modal.kind === "report" ? "Reason" : "Thread name"} className="field" />
            <button className="btn-primary mt-3 w-full">{modal.kind === "report" ? "Send report" : "Create thread"}</button>
          </form>
        </Modal>
      )}
      {modal?.kind === "poll" && (
        <Modal title="Create a poll" onClose={() => setModal(null)}>
          <form onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const options = String(f.get("options")).split("\n").map((o) => o.trim()).filter(Boolean);
            if (options.length < 2 || options.length > 10) return alert("Write 2 to 10 options, one per line.");
            const hours = Number(f.get("hours")) || null;
            setModal(null);
            stick.current = true;
            await run(db().rpc("create_poll", { c: channel.id, question: String(f.get("question")), options, multiple: f.get("multiple") === "on", hours }));
          }} className="space-y-3">
            <input name="question" required maxLength={200} placeholder="Question" aria-label="Question" className="field" />
            <textarea name="options" required rows={4} placeholder={"One option per line"} aria-label="Options" className="field" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="multiple" className="size-4 accent-emerald-500" /> Allow several choices</label>
            <select name="hours" aria-label="Closes after" className="field">
              <option value="">Never closes</option><option value="1">Closes in 1 hour</option><option value="24">Closes in 1 day</option><option value="168">Closes in 1 week</option>
            </select>
            <button className="btn-primary w-full">Post poll</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
