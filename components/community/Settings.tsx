"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { assetUrl, CATEGORIES, CHANNEL_PERMS, db, friendly, P, SERVER_PERMS, upload, type Channel, type Emoji, type Role } from "@/lib/community";
import { shrink } from "@/lib/shrink";
import { formatTime } from "@/lib/time";
import Members from "./Members";
import { Invite } from "./ServerApp";
import { useServer, type ServerData } from "./useServer";
import { Files, Loading, Notice, ServerIcon } from "./ui";

type Result = PromiseLike<{ error: { message: string } | null }>;
type Ctx = ServerData & { me: string; run: (call: Result, done?: string) => Promise<boolean>; has: (bit: number) => boolean };

export default function Settings({ id, me }: { id: string; me: string }) {
  const { data, gone, reload } = useServer(id, me);
  const [tab, setTab] = useState("Overview");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  const run = useCallback(async (call: Result, done = "Saved.") => {
    setError(""); setOk("");
    const { error } = await call;
    if (error) setError(friendly(error.message));
    else setOk(done);
    await reload();
    return !error;
  }, [reload]);

  if (gone) return <p className="wrap card my-10">You&apos;re not a member of this server.</p>;
  if (!data) return <div className="wrap py-8"><Loading /></div>;
  const has = (bit: number) => (data.access.perms & bit) !== 0;
  const ctx: Ctx = { ...data, me, run, has };
  const tabs: [string, boolean, ReactNode][] = [
    ["Overview", has(P.manageServer | P.reports), <Overview key="o" {...ctx} />],
    ["Server", has(P.manageServer), <ServerForm key="s" {...ctx} />],
    ["Channels", has(P.manageChannel), <Channels key="c" {...ctx} />],
    ["Roles", has(P.manageRoles), <Roles key="r" {...ctx} />],
    ["Members", has(P.manageRoles | P.kick | P.ban | P.timeout | P.approve), <MemberAdmin key="m" {...ctx} />],
    ["Moderation", has(P.reports | P.ban), <Moderation key="x" {...ctx} />],
    ["Invites", has(P.manageInvites), <Invites key="i" {...ctx} />],
    ["Emojis", has(P.emojis), <Emojis key="e" {...ctx} />],
  ];
  const allowed = tabs.filter(([, can]) => can);
  const current = allowed.find(([name]) => name === tab) ?? allowed[0];

  if (!current) {
    return (
      <div className="wrap !max-w-md py-12 text-center">
        <p className="card">Only this server&apos;s staff can open these settings.</p>
        <Link href={`/s/${id}`} className="btn-primary mt-4">Back to the server</Link>
      </div>
    );
  }
  return (
    <div className="wrap !max-w-3xl py-6">
      <div className="flex items-center gap-3">
        <ServerIcon name={data.server.name} path={data.server.icon_path} />
        <h1 className="min-w-0 flex-1 truncate text-2xl font-black">{data.server.name}</h1>
        <Link href={`/s/${id}`} className="btn-ghost !py-2">Open chat</Link>
      </div>
      <div role="tablist" className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {allowed.map(([name]) => (
          <button key={name} role="tab" aria-selected={current[0] === name} type="button" onClick={() => { setTab(name); setError(""); setOk(""); }}
            className={`chip shrink-0 cursor-pointer !py-2 ${current[0] === name ? "!border-gold !bg-gold/20 !text-gold" : ""}`}>{name}</button>
        ))}
      </div>
      <div className="sticky top-16 z-10 rounded-lg bg-ink/95 px-2"><Notice error={error} ok={ok} /></div>
      <div className="mt-3 space-y-4">{current[2]}</div>
    </div>
  );
}

function Overview({ server, run }: Ctx) {
  const [stats, setStats] = useState<{ members: number; online: number; new_week: number; messages_week: number; open_reports: number; days: { day: string; messages: number; joins: number }[] } | null>(null);
  useEffect(() => {
    db().rpc("server_stats", { s: server.id }).then(({ data, error }) => { if (error) run(Promise.resolve({ error })); else setStats(data); });
  }, [server.id, run]);
  if (!stats) return <Loading />;
  const next = 100 * (server.level + 1) ** 2;
  const base = 100 * server.level ** 2;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {([["Members", stats.members], ["Online", stats.online], ["New this week", stats.new_week], ["Messages this week", stats.messages_week], ["Open reports", stats.open_reports]] as const).map(([label, value]) => (
          <div key={label} className="card !p-3 text-center"><p className="gold-text text-2xl font-black">{value}</p><p className="text-xs text-muted">{label}</p></div>
        ))}
      </div>
      {(["messages", "joins"] as const).map((key) => {
        const max = Math.max(1, ...stats.days.map((d) => d[key]));
        return (
          <figure key={key} className="card !p-4">
            <figcaption className="text-sm font-bold">{key === "messages" ? "Message activity" : "Growth: new members"} · last 14 days</figcaption>
            <div className="mt-3 flex h-24 items-end gap-1">
              {stats.days.map((d) => (
                <div key={d.day} title={`${d.day}: ${d[key]}`} aria-label={`${d.day}: ${d[key]}`} className="flex-1 rounded-t bg-gradient-to-t from-emerald-700 to-brand" style={{ height: `${Math.max(2, (d[key] / max) * 100)}%` }} />
              ))}
            </div>
            <p className="mt-1 flex justify-between text-[10px] text-muted"><span>{stats.days[0]?.day}</span><span>highest: {max}</span><span>{stats.days.at(-1)?.day}</span></p>
          </figure>
        );
      })}
      <div className="card !p-4">
        <p className="font-bold">Server level {server.level}</p>
        <progress value={server.xp - base} max={next - base} aria-label="Progress to next level" className="mt-2 h-2 w-full accent-emerald-400" />
        <p className="text-xs text-muted">{server.xp} XP · {next - server.xp} XP to level {server.level + 1}. Members earn XP for real messages (at most one a minute, 50 a day, repeats don&apos;t count).</p>
        <ul className="mt-3 space-y-1 text-sm">
          <li>{server.level >= 1 ? "✅" : "🔒"} Level 1: 30 emoji and 30 sticker slots</li>
          <li>{server.level >= 2 ? "✅" : "🔒"} Level 2: 40 slots</li>
          <li>{server.level >= 3 ? "✅" : "🔒"} Level 3: gold border in discovery, 50 slots</li>
        </ul>
      </div>
    </>
  );
}

function ServerForm({ server, roles, channels, me, run }: Ctx) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function image(kind: "icon_path" | "banner_path", file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const small = await shrink(file, kind === "icon_path" ? 512 : 1600);
      const { path } = await upload("server-assets", server.id, small, () => {});
      const old = server[kind];
      if (await run(db().from("servers").update({ [kind]: path }).eq("id", server.id), "Picture updated.") && old) await db().storage.from("server-assets").remove([old]);
    } catch {
      await run(Promise.resolve({ error: { message: "Could not use that picture" } }));
    }
    setBusy(false);
  }

  return (
    <>
      <div className="card space-y-3 !p-4">
        {(["icon_path", "banner_path"] as const).map((kind) => (
          <label key={kind} className="block text-sm font-bold">{kind === "icon_path" ? "Icon" : "Banner"}
            {server[kind] && <img src={assetUrl(server[kind]!)} alt="" className={kind === "icon_path" ? "my-2 size-16 rounded-2xl object-cover" : "my-2 h-24 w-full rounded-xl object-cover"} />}
            <input type="file" accept="image/*" disabled={busy} onChange={(e) => image(kind, e.target.files?.[0])} className="field mt-1 !text-sm" />
          </label>
        ))}
      </div>
      <form className="card space-y-3 !p-4" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const flag = (name: string) => f.get(name) === "on";
        run(db().from("servers").update({
          name: String(f.get("name")).trim(), description: String(f.get("description")), category: String(f.get("category")),
          is_public: flag("is_public"), join_approval: flag("join_approval"), require_verification: flag("require_verification"),
          verify_rules: String(f.get("verify_rules")), verify_min_days: Number(f.get("verify_min_days")) || 0, verify_staff: flag("verify_staff"),
          verify_role_id: String(f.get("verify_role_id")) || null, welcome_enabled: flag("welcome_enabled"),
          welcome_message: String(f.get("welcome_message")), welcome_channel_id: String(f.get("welcome_channel_id")) || null,
        }).eq("id", server.id));
      }}>
        <label className="block text-sm font-bold">Name<input name="name" required minLength={2} maxLength={50} defaultValue={server.name} className="field mt-1" /></label>
        <label className="block text-sm font-bold">Description<textarea name="description" maxLength={300} rows={3} defaultValue={server.description} className="field mt-1" /></label>
        <label className="block text-sm font-bold">Category<select name="category" defaultValue={server.category} className="field mt-1 capitalize">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <Check name="is_public" on={server.is_public} label="Public (listed in discovery)" />
        <Check name="join_approval" on={server.join_approval} label="Staff approve every new member" />

        <h3 className="border-t border-gold/20 pt-3 font-bold">Welcome message</h3>
        <Check name="welcome_enabled" on={server.welcome_enabled} label="Welcome new members" />
        <label className="block text-sm">Message (use {"{user}"}, {"{server}"}, {"{count}"})<textarea name="welcome_message" required maxLength={500} rows={2} defaultValue={server.welcome_message} className="field mt-1" /></label>
        <label className="block text-sm">Welcome channel
          <select name="welcome_channel_id" defaultValue={server.welcome_channel_id ?? ""} className="field mt-1">
            <option value="">None</option>
            {channels.filter((c) => c.type !== "voice").map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
          </select>
        </label>

        <h3 className="border-t border-gold/20 pt-3 font-bold">Verification</h3>
        <Check name="require_verification" on={server.require_verification} label="New members must verify before they see anything" />
        <label className="block text-sm">Rules they must accept<textarea name="verify_rules" maxLength={1000} rows={3} defaultValue={server.verify_rules} className="field mt-1" /></label>
        <label className="block text-sm">Minimum account age in days<input name="verify_min_days" type="number" min={0} max={365} defaultValue={server.verify_min_days} className="field mt-1" /></label>
        <Check name="verify_staff" on={server.verify_staff} label="Staff must approve verification" />
        <label className="block text-sm">Role given on verification
          <select name="verify_role_id" defaultValue={server.verify_role_id ?? ""} className="field mt-1">
            <option value="">None</option>
            {roles.filter((r) => r.kind === "custom").map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
        <button className="btn-primary w-full">Save settings</button>
      </form>
      {server.owner_id === me && (
        <div className="card !border-red-400/40 !p-4">
          <p className="font-bold text-red-300">Delete server</p>
          <p className="text-sm text-muted">This removes every channel, message and role. It can&apos;t be undone.</p>
          <button type="button" className="btn-ghost mt-3 !text-red-300" onClick={async () => {
            const typed = prompt(`Type the server name to delete it: ${server.name}`);
            if (typed === null) return;
            const { error } = await db().rpc("delete_server", { s: server.id, confirm_name: typed });
            if (error) await run(Promise.resolve({ error: { message: "The name didn't match" } }));
            else router.push("/servers");
          }}>Delete this server</button>
        </div>
      )}
    </>
  );
}

const Check = ({ name, on, label }: { name: string; on: boolean; label: string }) => (
  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name={name} defaultChecked={on} className="size-4 accent-emerald-500" /> {label}</label>
);

const SLOW = [[0, "Off"], [5, "5s"], [15, "15s"], [30, "30s"], [60, "1m"], [300, "5m"], [900, "15m"], [3600, "1h"], [21600, "6h"]] as const;

function ChannelFields({ channel, categories }: { channel?: Channel; categories: Ctx["categories"] }) {
  return (
    <>
      <input name="name" required maxLength={32} defaultValue={channel?.name} placeholder="Channel name" aria-label="Channel name" className="field" />
      <input name="description" maxLength={200} defaultValue={channel?.description} placeholder="Description" aria-label="Channel description" className="field" />
      <select name="category_id" aria-label="Category" defaultValue={channel?.category_id ?? categories[0]?.id ?? ""} className="field">
        <option value="">No category</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <label className="block text-sm">Slow mode
        <select name="slowmode" defaultValue={channel?.slowmode ?? 0} className="field mt-1">{SLOW.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </label>
      <Check name="is_private" on={Boolean(channel?.is_private)} label="Private: only chosen roles and members" />
    </>
  );
}

const channelValues = (f: FormData) => ({
  name: String(f.get("name")).trim(), description: String(f.get("description")), category_id: String(f.get("category_id")) || null,
  slowmode: Number(f.get("slowmode")), is_private: f.get("is_private") === "on",
});

function Channels(ctx: Ctx) {
  const { server, categories, channels, run } = ctx;
  const [open, setOpen] = useState("");
  return (
    <>
      <div className="card !p-4">
        <p className="font-bold">Categories</p>
        {categories.map((c) => (
          <div key={c.id} className="mt-2 flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-sm">{c.name}</span>
            <button type="button" className="chip cursor-pointer" onClick={() => { const name = prompt("Category name", c.name)?.trim(); if (name) run(db().from("server_categories").update({ name }).eq("id", c.id)); }}>Rename</button>
            <button type="button" className="chip cursor-pointer !text-red-300" onClick={() => confirm(`Delete category ${c.name}? Its channels are kept.`) && run(db().from("server_categories").delete().eq("id", c.id), "Deleted.")}>Delete</button>
          </div>
        ))}
        <form className="mt-3 flex gap-2" onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          run(db().from("server_categories").insert({ server_id: server.id, name: String(new FormData(form).get("name")), position: categories.length }), "Category added.").then((done) => done && form.reset());
        }}>
          <input name="name" required maxLength={32} placeholder="New category" aria-label="New category" className="field !py-2" />
          <button className="btn-ghost !py-2">Add</button>
        </form>
      </div>
      <ul className="space-y-2">
        {channels.map((c) => (
          <li key={c.id} className="card !p-4">
            <button type="button" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? "" : c.id)} className="flex w-full cursor-pointer items-center gap-2 text-left">
              <b className="min-w-0 flex-1 truncate">{c.type === "voice" ? "🔊" : c.type === "announcement" ? "📣" : "#"} {c.name} {c.is_private && "🔒"}</b>
              <span className="text-xs text-muted">{open === c.id ? "Close" : "Edit"}</span>
            </button>
            {open === c.id && (
              <>
                <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); run(db().from("channels").update(channelValues(new FormData(e.currentTarget))).eq("id", c.id)); }}>
                  <ChannelFields channel={c} categories={categories} />
                  <div className="flex gap-2">
                    <button className="btn-primary flex-1 !py-2">Save channel</button>
                    <button type="button" className="btn-ghost !py-2 !text-red-300" onClick={() => confirm(`Delete #${c.name} and all its messages?`) && run(db().from("channels").delete().eq("id", c.id), "Channel deleted.")}>Delete</button>
                  </div>
                </form>
                <Overrides {...ctx} channel={c} />
              </>
            )}
          </li>
        ))}
      </ul>
      <form className="card space-y-2 !p-4" onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        run(db().from("channels").insert({ ...channelValues(f), server_id: server.id, type: String(f.get("type")), position: channels.length }), "Channel created.").then((done) => done && form.reset());
      }}>
        <p className="font-bold">New channel</p>
        <select name="type" aria-label="Channel type" className="field"><option value="text">Text</option><option value="voice">Voice</option><option value="announcement">Announcement</option></select>
        <ChannelFields categories={categories} />
        <button className="btn-primary w-full">Create channel</button>
      </form>
    </>
  );
}

type Override = { id: string; role_id: string | null; user_id: string | null; allow: number; deny: number };

/** Per-channel permissions for a role or a single member. */
function Overrides({ channel, roles, members, access, run }: Ctx & { channel: Channel }) {
  const [list, setList] = useState<Override[]>([]);
  const [target, setTarget] = useState("");
  const load = useCallback(async () => {
    const { data } = await db().from("channel_overrides").select("id, role_id, user_id, allow, deny").eq("channel_id", channel.id);
    setList(data ?? []);
  }, [channel.id]);
  useEffect(() => { load(); }, [load]);

  const [kind, key] = target.split(":");
  const existing = list.find((o) => (kind === "r" ? o.role_id === key : o.user_id === key));
  const mine = access.channels[channel.id] ?? 0;
  const perms = CHANNEL_PERMS.filter(([bit]) => (channel.type === "voice" ? bit & (P.view | P.manageChannel | P.connect | P.speak) : !(bit & (P.connect | P.speak))));
  const nameOf = (o: Override) => o.role_id ? roles.find((r) => r.id === o.role_id)?.name : `@${members.find((m) => m.user_id === o.user_id)?.username}`;

  return (
    <div className="mt-4 border-t border-gold/20 pt-3">
      <p className="text-sm font-bold">Permissions in this channel</p>
      {channel.is_private && <p className="text-xs text-muted">Allow “View channel” for the roles or members who should get in.</p>}
      {list.length > 0 && <p className="mt-1 text-xs text-muted">Custom rules: {list.map(nameOf).join(", ")}</p>}
      <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Role or member" className="field mt-2">
        <option value="">Choose a role or member…</option>
        <optgroup label="Roles">{roles.filter((r) => r.kind !== "owner").map((r) => <option key={r.id} value={`r:${r.id}`}>{r.kind === "member" ? "Everyone (Member)" : r.name}</option>)}</optgroup>
        <optgroup label="Members">{members.map((m) => <option key={m.user_id} value={`u:${m.user_id}`}>@{m.username}</option>)}</optgroup>
      </select>
      {target && (
        <form key={`${target}:${existing?.id}`} className="mt-2 space-y-1" onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          let allow = 0, deny = 0;
          for (const [bit] of perms) {
            if (f.get(String(bit)) === "allow") allow |= bit;
            if (f.get(String(bit)) === "deny") deny |= bit;
          }
          const supabase = db();
          if (existing && !await run(supabase.from("channel_overrides").delete().eq("id", existing.id))) return;
          if (allow || deny) await run(supabase.from("channel_overrides").insert({ channel_id: channel.id, [kind === "r" ? "role_id" : "user_id"]: key, allow, deny }), "Permissions saved.");
          else await run(Promise.resolve({ error: null }), "Custom rule removed.");
          load();
        }}>
          {perms.map(([bit, label]) => (
            <label key={bit} className="flex items-center justify-between gap-2 text-sm">
              {label}
              <select name={String(bit)} disabled={!(mine & bit)} defaultValue={existing && existing.allow & bit ? "allow" : existing && existing.deny & bit ? "deny" : ""} className="field !w-28 !py-1.5 !text-sm">
                <option value="">Default</option><option value="allow">Allow</option><option value="deny">Deny</option>
              </select>
            </label>
          ))}
          <button className="btn-ghost w-full !py-2">Save permissions</button>
        </form>
      )}
    </div>
  );
}

function Roles({ server, roles, access, run }: Ctx) {
  const [open, setOpen] = useState("");
  const form = (role: Role | null) => (
    <form className="mt-3 space-y-2" onSubmit={(e) => {
      e.preventDefault();
      const el = e.currentTarget;
      const f = new FormData(el);
      const perms = [...CHANNEL_PERMS, ...SERVER_PERMS].reduce((sum, [bit]) => (f.get(String(bit)) === "on" ? sum | bit : sum), 0);
      run(db().rpc("save_role", { s: server.id, r: role?.id ?? null, p_name: role?.kind === "member" ? "Member" : String(f.get("name")), p_color: String(f.get("color")), p_perms: perms, p_position: Number(f.get("position") ?? 0) }), role ? "Role saved." : "Role created.")
        .then((done) => done && !role && el.reset());
    }}>
      {role?.kind !== "member" && <input name="name" required maxLength={32} defaultValue={role?.name} placeholder="Role name" aria-label="Role name" className="field" />}
      <label className="flex items-center gap-3 text-sm">Colour <input type="color" name="color" defaultValue={role?.color ?? "#60a5fa"} className="h-9 w-16" /></label>
      {role?.kind !== "member" && (
        <label className="block text-sm">Rank (higher outranks lower, below {Math.min(access.rank, 999)})
          <input type="number" name="position" min={1} max={Math.min(access.rank, 999) - 1} required defaultValue={role?.position ?? 10} className="field mt-1" />
        </label>
      )}
      <div className="grid gap-1 sm:grid-cols-2">
        {[...CHANNEL_PERMS, ...SERVER_PERMS].map(([bit, label]) => (
          <label key={bit} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={String(bit)} defaultChecked={Boolean((role?.perms ?? 0) & bit)} disabled={!(access.perms & bit) && !((role?.perms ?? 0) & bit)} className="size-4 accent-emerald-500" /> {label}
          </label>
        ))}
      </div>
      <button className="btn-primary w-full !py-2">{role ? "Save role" : "Create role"}</button>
    </form>
  );
  return (
    <>
      <ul className="space-y-2">
        {roles.map((r) => {
          const editable = r.kind !== "owner" && r.position < access.rank;
          return (
            <li key={r.id} className="card !p-4">
              <div className="flex items-center gap-2">
                <span className="size-3 rounded-full" style={{ background: r.color }} />
                <b className="min-w-0 flex-1 truncate" style={{ color: r.color }}>{r.name}</b>
                <span className="text-xs text-muted">rank {r.position}</span>
                {editable && <button type="button" className="chip cursor-pointer" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? "" : r.id)}>Edit</button>}
                {editable && r.kind !== "member" && <button type="button" className="chip cursor-pointer !text-red-300" onClick={() => confirm(`Delete the ${r.name} role?`) && run(db().rpc("delete_role", { r: r.id }), "Role deleted.")}>Delete</button>}
              </div>
              {open === r.id && form(r)}
            </li>
          );
        })}
      </ul>
      <div className="card !p-4"><p className="font-bold">New role</p>{form(null)}</div>
    </>
  );
}

function MemberAdmin({ me, server, members, roles, channels, access, has, run }: Ctx) {
  const [requests, setRequests] = useState<{ user_id: string; profiles: { username: string } | null }[]>([]);
  const load = useCallback(async () => {
    if (!(access.perms & P.approve)) return;
    const { data } = await db().from("join_requests").select("user_id, profiles!join_requests_user_id_fkey(username)").eq("server_id", server.id);
    setRequests((data ?? []) as unknown as typeof requests);
  }, [server.id, access.perms]);
  useEffect(() => { load(); }, [load]);
  const waiting = members.filter((m) => !m.verified);
  return (
    <>
      {has(P.approve) && (requests.length > 0 || waiting.length > 0) && (
        <div className="card !p-4">
          {requests.length > 0 && <p className="font-bold">Join requests</p>}
          {requests.map((r) => (
            <div key={r.user_id} className="mt-2 flex items-center gap-2">
              <Link href={`/u/${r.profiles?.username}`} className="min-w-0 flex-1 truncate">@{r.profiles?.username}</Link>
              {[true, false].map((accept) => (
                <button key={String(accept)} type="button" className={`${accept ? "btn-primary" : "btn-ghost"} !px-3 !py-1.5`}
                  onClick={() => run(db().rpc("decide_request", { s: server.id, u: r.user_id, accept }), accept ? "Accepted." : "Declined.").then(load)}>{accept ? "Accept" : "Decline"}</button>
              ))}
            </div>
          ))}
          {waiting.length > 0 && <p className="mt-3 font-bold">Waiting for verification</p>}
          {waiting.map((m) => (
            <div key={m.user_id} className="mt-2 flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate">@{m.username}</span>
              <button type="button" className="btn-primary !px-3 !py-1.5" onClick={() => run(db().rpc("approve_member", { s: server.id, u: m.user_id }), "Verified.")}>Verify</button>
            </div>
          ))}
        </div>
      )}
      <div className="card !p-1"><Members me={me} server={server} members={members} roles={roles} channels={channels} perms={access.perms} rank={access.rank} reload={() => run(Promise.resolve({ error: null }), "")} /></div>
    </>
  );
}

type Report = { id: string; reason: string; snapshot: string; created_at: string; resolved_at: string | null; reporter_id: string; target_id: string | null; message_id: string | null };
type Log = { id: number; action: string; detail: string; created_at: string; actor_id: string | null; target_id: string | null };
type Past = { id: number; action: string; body: string; attachments: { path: string; name: string; type: string; size: number }[]; created_at: string; author_id: string | null; actor_id: string | null };

function Moderation({ server, members, has, run }: Ctx) {
  const [reports, setReports] = useState<Report[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [past, setPast] = useState<Past[]>([]);
  const [bans, setBans] = useState<{ user_id: string; reason: string }[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const supabase = db();
    const of = <T,>(table: string, columns: string) => supabase.from(table).select(columns).eq("server_id", server.id).order("created_at", { ascending: false }).limit(50).then((r) => (r.data ?? []) as T[]);
    const [r, l, h, b] = await Promise.all([
      of<Report>("server_reports", "id, reason, snapshot, created_at, resolved_at, reporter_id, target_id, message_id"),
      of<Log>("audit_log", "id, action, detail, created_at, actor_id, target_id"),
      of<Past>("message_history", "id, action, body, attachments, created_at, author_id, actor_id"),
      of<{ user_id: string; reason: string }>("server_bans", "user_id, reason"),
    ]);
    // Some of these people have left, so their names come from their profiles.
    const ids = [...new Set([...r.flatMap((x) => [x.reporter_id, x.target_id]), ...l.flatMap((x) => [x.actor_id, x.target_id]), ...h.flatMap((x) => [x.author_id, x.actor_id]), ...b.map((x) => x.user_id)].filter(Boolean))] as string[];
    const people = ids.length ? await supabase.from("profiles").select("id, username").in("id", ids) : { data: [] };
    setNames(Object.fromEntries((people.data ?? []).map((p) => [p.id, p.username])));
    setReports(r); setLogs(l); setPast(h); setBans(b);
  }, [server.id]);
  useEffect(() => { load(); }, [load]);
  const who = (id: string | null) => (id ? `@${names[id] ?? members.find((m) => m.user_id === id)?.username ?? "unknown"}` : "");

  return (
    <>
      {has(P.reports) && (
        <div className="card !p-4">
          <p className="font-bold">Reports</p>
          {reports.length === 0 && <p className="mt-1 text-sm text-muted">No reports.</p>}
          {reports.map((r) => (
            <div key={r.id} className={`mt-3 border-t border-line pt-3 text-sm ${r.resolved_at ? "opacity-60" : ""}`}>
              <p><b>{who(r.target_id)}</b> reported by {who(r.reporter_id)} · <span className="text-muted">{formatTime(r.created_at)}</span></p>
              <p className="break-words">{r.reason}</p>
              {r.snapshot && <blockquote className="mt-1 break-words border-l-2 border-gold pl-2 text-muted">{r.snapshot}</blockquote>}
              {r.resolved_at ? <p className="text-emerald-400">Resolved</p>
                : <button type="button" className="chip mt-1 cursor-pointer" onClick={() => run(db().rpc("resolve_server_report", { r: r.id }), "Resolved.").then(load)}>Mark resolved</button>}
            </div>
          ))}
        </div>
      )}
      {has(P.ban) && (
        <div className="card !p-4">
          <p className="font-bold">Banned members</p>
          {bans.length === 0 && <p className="mt-1 text-sm text-muted">Nobody is banned.</p>}
          {bans.map((b) => (
            <div key={b.user_id} className="mt-2 flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 break-words">{who(b.user_id)} {b.reason && <span className="text-muted">· {b.reason}</span>}</span>
              <button type="button" className="chip cursor-pointer" onClick={() => run(db().rpc("moderate", { s: server.id, u: b.user_id, action: "unban" }), "Unbanned.").then(load)}>Unban</button>
            </div>
          ))}
        </div>
      )}
      {has(P.reports) && (
        <>
          <details className="card !p-4">
            <summary className="cursor-pointer font-bold">Edited and deleted messages</summary>
            {past.map((h) => (
              <div key={h.id} className="mt-2 border-t border-line pt-2 text-sm">
                <p className="text-muted">{who(h.author_id)}&apos;s message · {h.action === "edit" ? "edited" : "deleted"} by {who(h.actor_id)} · {formatTime(h.created_at)}</p>
                <p className="break-words">{h.body}</p>
                {h.attachments.length > 0 && <Files bucket="server-files" files={h.attachments} />}
              </div>
            ))}
            {past.length === 0 && <p className="mt-2 text-sm text-muted">Nothing yet.</p>}
          </details>
          <div className="card !p-4">
            <p className="font-bold">Audit log</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {logs.map((l) => (
                <li key={l.id} className="break-words"><span className="text-xs text-muted">{formatTime(l.created_at)}</span> · <b>{who(l.actor_id)}</b> {l.action.replaceAll("_", " ")} {who(l.target_id)} <span className="text-muted">{l.detail}</span></li>
              ))}
            </ul>
          </div>
        </>
      )}
    </>
  );
}

type InviteRow = { code: string; uses: number; max_uses: number | null; expires_at: string | null; revoked: boolean; invite_uses: { profiles: { username: string } | null }[] };

function Invites({ server, run }: Ctx) {
  const [list, setList] = useState<InviteRow[] | null>(null);
  const load = useCallback(async () => {
    const { data } = await db().from("invites").select("code, uses, max_uses, expires_at, revoked, invite_uses(profiles!invite_uses_user_id_fkey(username))").eq("server_id", server.id).order("created_at", { ascending: false }).limit(50);
    setList((data ?? []) as unknown as InviteRow[]);
  }, [server.id]);
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <div className="card !p-4"><Invite serverId={server.id} custom created={load} /></div>
      {list === null ? <Loading /> : list.map((i) => {
        const dead = i.revoked || (i.expires_at && new Date(i.expires_at) < new Date()) || (i.max_uses && i.uses >= i.max_uses);
        return (
          <div key={i.code} className={`card !p-4 text-sm ${dead ? "opacity-60" : ""}`}>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate text-gold">{i.code}</code>
              {i.revoked ? <span>Revoked</span> : dead ? <span>Expired</span> : <button type="button" className="chip cursor-pointer !text-red-300" onClick={() => run(db().rpc("revoke_invite", { invite: i.code }), "Revoked.").then(load)}>Revoke</button>}
            </div>
            <p className="text-muted">{i.uses}{i.max_uses ? `/${i.max_uses}` : ""} uses · {i.expires_at ? `expires ${formatTime(i.expires_at)}` : "never expires"}</p>
            {i.invite_uses.length > 0 && <p className="break-words text-xs text-muted">Used by {i.invite_uses.map((u) => `@${u.profiles?.username}`).join(", ")}</p>}
          </div>
        );
      })}
    </>
  );
}

function Emojis({ server, emojis, run }: Ctx) {
  const [progress, setProgress] = useState<number | null>(null);
  return (
    <>
      <form className="card space-y-2 !p-4" onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        const file = f.get("file") as File;
        if (!["image/png", "image/gif", "image/webp", "image/jpeg"].includes(file.type) || file.size > 512 * 1024) {
          return run(Promise.resolve({ error: { message: "Use a PNG, GIF, WEBP or JPG under 512 KB" } }));
        }
        setProgress(0);
        try {
          const { path } = await upload("server-assets", server.id, file, setProgress);
          if (await run(db().from("server_emojis").insert({ server_id: server.id, name: String(f.get("name")).toLowerCase(), kind: String(f.get("kind")), collection: String(f.get("collection")).trim(), path }), "Added.")) form.reset();
          else await db().storage.from("server-assets").remove([path]);
        } catch (error) {
          await run(Promise.resolve({ error: error as Error }));
        }
        setProgress(null);
      }}>
        <p className="font-bold">Add an emoji or sticker</p>
        <select name="kind" aria-label="Kind" className="field"><option value="emoji">Emoji</option><option value="sticker">Sticker</option></select>
        <input name="name" required pattern="[A-Za-z0-9_]{2,24}" title="2-24 letters, numbers or _" placeholder="Name" aria-label="Name" className="field" />
        <input name="collection" maxLength={32} placeholder="Sticker collection (optional)" aria-label="Sticker collection" className="field" />
        <input name="file" type="file" required accept="image/png,image/gif,image/webp,image/jpeg" aria-label="Picture" className="field !text-sm" />
        {progress !== null && <progress value={progress} max={100} aria-label="Upload progress" className="h-1.5 w-full accent-emerald-400" />}
        <button className="btn-primary w-full" disabled={progress !== null}>Upload</button>
      </form>
      {(["emoji", "sticker"] as const).map((kind) => {
        const list = emojis.filter((e: Emoji) => e.kind === kind);
        return (
          <div key={kind} className="card !p-4">
            <p className="font-bold capitalize">{kind}s · {list.length}/{20 + 10 * server.level}</p>
            <ul className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-5">
              {list.map((e) => (
                <li key={e.id} className="text-center text-xs">
                  <img src={assetUrl(e.path)} alt={e.name} className="mx-auto size-14 object-contain" />
                  <p className="truncate">:{e.name}:</p>
                  <button type="button" className="cursor-pointer text-red-300" onClick={async () => { if (confirm(`Delete ${e.name}?`) && await run(db().from("server_emojis").delete().eq("id", e.id), "Deleted.")) await db().storage.from("server-assets").remove([e.path]); }}>Delete</button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}
