"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { db, friendly, P, STAFF, type Channel } from "@/lib/community";
import ChannelView, { type Thread } from "./ChannelView";
import Events from "./Events";
import Members from "./Members";
import { useServer } from "./useServer";
import { useVoice } from "./useVoice";
import { Loading, Modal, Notice, ServerIcon } from "./ui";

type Rail = { id: string; name: string; icon_path: string | null };

export default function ServerApp({ id, me }: { id: string; me: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const { data, gone, reload } = useServer(id, me);
  const voice = useVoice(me);
  const [rail, setRail] = useState<Rail[]>([]);
  const [current, setCurrent] = useState(params.get("c") ?? "");
  const [view, setView] = useState<"chat" | "events">(params.get("view") === "events" ? "events" : "chat");
  const [thread, setThread] = useState<Thread | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [people, setPeople] = useState(false);
  const [invite, setInvite] = useState(false);
  const [rules, setRules] = useState("");

  useEffect(() => {
    db().from("server_members").select("servers(id, name, icon_path)").eq("user_id", me).order("joined_at")
      .then(({ data }) => setRail((data ?? []).map((r) => r.servers as unknown as Rail).filter(Boolean)));
  }, [me, data?.server.name, data?.server.icon_path]);

  const select = useCallback((channel: Channel) => {
    setCurrent(channel.id); setView("chat"); setThread(null); setDrawer(false);
    window.history.replaceState(null, "", `/s/${id}?c=${channel.id}`);
  }, [id]);

  if (gone) {
    return (
      <div className="wrap !max-w-md py-16 text-center">
        <p className="card">You&apos;re not a member of this server.</p>
        <Link href="/servers" className="btn-primary mt-4">Find servers</Link>
      </div>
    );
  }
  if (!data) return <div className="wrap py-6"><Loading /></div>;

  const { server, access, categories, channels, roles, members, emojis, unread, membership } = data;
  const has = (bit: number) => (access.perms & bit) !== 0;
  const owner = server.owner_id === me;

  if (!owner && server.require_verification && !membership?.verified) {
    return (
      <div className="wrap !max-w-md py-10">
        <div className="card">
          <h1 className="text-xl font-bold">Verify to enter {server.name}</h1>
          {server.verify_rules && <p className="mt-3 whitespace-pre-wrap text-sm">{server.verify_rules}</p>}
          {server.verify_min_days > 0 && <p className="mt-3 text-sm text-muted">Your FIXIT account must be at least {server.verify_min_days} days old.</p>}
          {server.verify_staff && <p className="mt-3 text-sm text-muted">A staff member approves new members.</p>}
          <button type="button" className="btn-primary mt-4 w-full" onClick={async () => {
            const { data, error } = await db().rpc("verify_me", { s: id, accept: true });
            setRules(error ? friendly(error.message) : data === "verified" ? "" : data === "waiting for staff" ? "Done. Waiting for a staff member to approve you." : "Your account is not old enough yet.");
            reload();
          }}>{server.verify_rules ? "I accept the rules" : "Verify me"}</button>
          <Notice ok={rules} />
          <button type="button" className="mt-4 cursor-pointer text-sm text-muted underline" onClick={async () => { await db().rpc("leave_server", { s: id }); router.push("/servers"); }}>Leave server</button>
        </div>
      </div>
    );
  }

  const text = channels.filter((c) => c.type !== "voice");
  const channel = text.find((c) => c.id === current && access.channels[c.id])
    ?? text.find((c) => c.id === server.welcome_channel_id && access.channels[c.id])
    ?? text.find((c) => access.channels[c.id]);
  const groups = [{ id: null as string | null, name: "Channels" }, ...categories];
  const inCall = channels.find((c) => c.id === voice.channel);
  const names = new Map(members.map((m) => [m.user_id, m.username]));

  const sidebar = (
    <div className="flex h-full min-h-0">
      <nav aria-label="Your servers" className="flex w-16 shrink-0 flex-col items-center gap-2 overflow-y-auto border-r border-gold/15 bg-ink/80 py-3">
        {rail.map((s) => (
          <Link key={s.id} href={`/s/${s.id}`} title={s.name} aria-label={s.name} aria-current={s.id === id ? "page" : undefined}
            className={`rounded-2xl transition hover:scale-105 ${s.id === id ? "ring-2 ring-brand shadow-[0_0_18px_rgba(52,211,153,0.6)]" : ""}`}>
            <ServerIcon name={s.name} path={s.icon_path} className="size-11 text-sm" />
          </Link>
        ))}
        <Link href="/servers" title="Find or create a server" aria-label="Find or create a server" className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-dashed border-gold/50 text-xl text-gold hover:border-brand">+</Link>
      </nav>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-panel">
        <div className="border-b border-gold/20 p-3">
          <h1 className="truncate text-base font-bold">{server.name}</h1>
          <p className="text-[11px] text-muted">{server.member_count} {server.member_count === 1 ? "member" : "members"} · Level {server.level}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {has(P.invite) && <button type="button" className="chip cursor-pointer" onClick={() => setInvite(true)}>Invite</button>}
            <button type="button" className="chip cursor-pointer" onClick={() => { setView("events"); setDrawer(false); }}>Events</button>
            {(access.perms & STAFF) !== 0 && <Link href={`/s/${id}/settings`} className="chip">⚙ Manage</Link>}
            {!owner && <button type="button" className="chip cursor-pointer !text-red-300" onClick={async () => { if (confirm(`Leave ${server.name}?`)) { await voice.leave(); await db().rpc("leave_server", { s: id }); router.push("/servers"); } }}>Leave</button>}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {groups.map((g) => {
            const list = channels.filter((c) => c.category_id === g.id && access.channels[c.id]);
            if (!list.length) return null;
            return (
              <div key={g.id ?? "none"} className="mb-3">
                <p className="px-2 text-[11px] font-bold uppercase text-muted">{g.name}</p>
                {list.map((c) => {
                  if (c.type === "voice") {
                    const inside = members.filter((m) => m.voice === c.id);
                    const here = voice.channel === c.id ? voice.peers.map((p) => p.user_id) : inside.map((m) => m.user_id);
                    return (
                      <div key={c.id}>
                        <button type="button" onClick={() => { if (access.channels[c.id] & P.connect && voice.channel !== c.id) voice.join(c.id, Boolean(access.channels[c.id] & P.speak)); }}
                          disabled={!(access.channels[c.id] & P.connect)}
                          className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-muted hover:bg-emerald-950 hover:text-white disabled:opacity-40">
                          🔊 <span className="truncate">{c.name}</span>{c.is_private && " 🔒"}
                        </button>
                        {here.map((u) => (
                          <p key={u} className="flex items-center gap-2 py-0.5 pl-8 text-xs">
                            <span className={`size-2 rounded-full ${voice.speaking.includes(u) ? "bg-brand shadow-[0_0_8px_3px_rgba(52,211,153,0.9)]" : "bg-slate-600"}`} />
                            <span className="truncate">{names.get(u) ?? "…"}</span>
                          </p>
                        ))}
                      </div>
                    );
                  }
                  const active = view === "chat" && channel?.id === c.id;
                  return (
                    <button key={c.id} type="button" onClick={() => select(c)} aria-current={active ? "page" : undefined}
                      className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left text-sm ${active ? "bg-emerald-900/70 text-white" : unread.has(c.id) ? "font-extrabold text-white hover:bg-emerald-950" : "text-muted hover:bg-emerald-950 hover:text-white"}`}>
                      <span className={c.type === "announcement" ? "text-gold" : ""}>{c.type === "announcement" ? "📣" : "#"}</span>
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      {c.is_private && <span aria-label="Private">🔒</span>}
                      {unread.has(c.id) && !active && <span aria-label="Unread" className="size-2 rounded-full bg-brand" />}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const list = <Members me={me} server={server} members={members} roles={roles} channels={channels} perms={access.perms} rank={access.rank} reload={reload} />;
  const mine = voice.channel ? access.channels[voice.channel] ?? 0 : 0;

  return (
    <div className="server-app mx-auto flex h-[calc(100dvh-8rem-env(safe-area-inset-bottom))] w-full max-w-[1500px] md:h-[calc(100dvh-4rem)]">
      <aside className="hidden w-72 shrink-0 border-r border-gold/20 md:block">{sidebar}</aside>
      {drawer && (
        <div className="fixed inset-x-0 bottom-0 top-16 z-30 flex md:hidden">
          <div className="animate-page w-[85%] max-w-xs">{sidebar}</div>
          <button type="button" aria-label="Close channels" className="flex-1 bg-black/70" onClick={() => setDrawer(false)} />
        </div>
      )}

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-gold/20 bg-ink/70 px-2 py-2">
          <button type="button" aria-label="Channels" onClick={() => setDrawer(true)} className="relative cursor-pointer rounded-lg px-3 py-1.5 text-lg md:hidden">
            ☰{unread.size > 0 && <span className="absolute right-1 top-1 size-2 rounded-full bg-brand" />}
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{view === "events" ? "📅 Events" : channel ? `${channel.type === "announcement" ? "📣 " : "# "}${channel.name}` : server.name}</p>
            {view === "chat" && channel?.description && <p className="truncate text-xs text-muted">{channel.description}</p>}
          </div>
          {view === "events" && channel && <button type="button" className="btn-ghost !px-3 !py-1.5" onClick={() => setView("chat")}>Back to chat</button>}
          <button type="button" aria-label="Members" aria-pressed={people} onClick={() => setPeople(!people)} className="cursor-pointer rounded-lg px-3 py-1.5 text-lg lg:hidden">👥</button>
        </header>

        {view === "events" ? <Events me={me} serverId={id} perms={access.perms} members={members} />
          : channel ? (
            <ChannelView key={`${channel.id}:${thread?.id ?? ""}`} me={me} serverId={id} channel={channel} thread={thread}
              perms={access.channels[channel.id]} members={members} roles={roles} emojis={emojis} unread={unread}
              openThread={setThread} focus={params.get("m") ?? undefined} />
          ) : <p className="p-8 text-center text-sm text-muted">There&apos;s no channel you can see yet.</p>}

        {voice.error && <p role="alert" className="border-t border-amber-400/40 px-3 py-1.5 text-xs text-amber-300">{voice.error}</p>}
        {voice.status !== "off" && (
          <div role="region" aria-label="Voice call" className="flex flex-wrap items-center gap-2 border-t border-brand/50 bg-emerald-950 px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-brand">{voice.status === "connecting" ? "Connecting…" : `🔊 ${inCall?.name ?? "Voice"}`}</p>
              <p className="truncate text-[11px] text-muted">
                {voice.peers.length <= 1 ? "Only you here" : voice.peers.filter((p) => p.user_id !== me).map((p) =>
                  `${names.get(p.user_id) ?? "…"}${p.muted ? " (muted)" : ""}${p.state !== "connected" ? " (connecting)" : ""}`).join(", ")}
              </p>
            </div>
            <button type="button" className="btn-ghost !px-3 !py-2 !text-xs" aria-pressed={voice.muted} disabled={!(mine & P.speak)} onClick={voice.toggleMute}>
              {!(mine & P.speak) ? "Listen only" : voice.muted ? "🔇 Unmute" : "🎙 Mute"}
            </button>
            <button type="button" className="btn-ghost !px-3 !py-2 !text-xs" aria-pressed={voice.deafened} onClick={voice.toggleDeafen}>{voice.deafened ? "Undeafen" : "🎧 Deafen"}</button>
            <button type="button" className="btn-ghost !px-3 !py-2 !text-xs !text-red-300" onClick={voice.leave}>Leave call</button>
          </div>
        )}
      </section>

      <aside className="hidden w-60 shrink-0 overflow-y-auto border-l border-gold/20 bg-panel/60 lg:block">{list}</aside>
      {people && (
        <div className="fixed inset-x-0 bottom-0 top-16 z-30 flex justify-end lg:hidden">
          <button type="button" aria-label="Close members" className="flex-1 bg-black/70" onClick={() => setPeople(false)} />
          <div className="animate-page w-72 max-w-[85%] overflow-y-auto bg-panel pb-16">{list}</div>
        </div>
      )}
      {invite && <Invite serverId={id} custom={has(P.manageInvites)} onClose={() => setInvite(false)} />}
    </div>
  );
}

export function Invite({ serverId, custom, onClose, created }: { serverId: string; custom: boolean; onClose?: () => void; created?: () => void }) {
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const form = (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setError(""); setCopied(false);
      const { data, error } = await db().rpc("create_invite", {
        s: serverId, custom: String(f.get("code") ?? "") || null, hours: Number(f.get("hours")) || null, uses_limit: Number(f.get("uses")) || null,
      });
      if (error) setError(friendly(error.message));
      else { setLink(`${location.origin}/invite/${data}`); created?.(); }
    }}>
      {custom && <input name="code" pattern="[A-Za-z0-9_\-]{4,32}" title="4-32 letters, numbers, - or _" placeholder="Custom code (optional)" aria-label="Custom code" className="field" />}
      <div className="grid grid-cols-2 gap-2">
        <select name="hours" aria-label="Expires" className="field" defaultValue="168">
          <option value="">Never expires</option><option value="1">1 hour</option><option value="24">1 day</option><option value="168">7 days</option><option value="720">30 days</option>
        </select>
        <select name="uses" aria-label="Maximum uses" className="field">
          <option value="">No use limit</option><option value="1">1 use</option><option value="10">10 uses</option><option value="100">100 uses</option>
        </select>
      </div>
      <button className="btn-primary w-full">Create invite link</button>
      {link && (
        <div className="flex gap-2">
          <input readOnly value={link} aria-label="Invite link" className="field !text-sm" onFocus={(e) => e.target.select()} />
          <button type="button" className="btn-ghost" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true); }}>{copied ? "Copied" : "Copy"}</button>
        </div>
      )}
      <Notice error={error} />
    </form>
  );
  return onClose ? <Modal title="Invite people" onClose={onClose}>{form}</Modal> : form;
}
