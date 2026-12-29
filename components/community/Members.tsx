"use client";

import Link from "next/link";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import { db, friendly, P, rankName, type Channel, type Member, type Role, type Server } from "@/lib/community";
import { formatTime } from "@/lib/time";
import { Modal, Notice } from "./ui";

export const topRole = (m: Member, roles: Role[]) =>
  roles.filter((r) => m.role_ids.includes(r.id)).sort((a, b) => b.position - a.position)[0];

export default function Members({ me, server, members, roles, channels, perms, rank, reload }: {
  me: string; server: Server; members: Member[]; roles: Role[]; channels: Channel[]; perms: number; rank: number; reload: () => void;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const shown = members.filter((m) => m.username.toLowerCase().includes(search.toLowerCase()));
  const member = members.find((m) => m.user_id === open);
  return (
    <div className="p-3">
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search members" aria-label="Search members" className="field !py-2 !text-sm" />
      {(["online", "idle", "offline"] as const).map((status) => {
        const list = shown.filter((m) => m.status === status);
        if (!list.length) return null;
        return (
          <section key={status} className="mt-4">
            <h3 className="text-[11px] font-bold uppercase text-muted">{status} — {list.length}</h3>
            <ul>
              {list.map((m) => {
                const role = topRole(m, roles);
                const voice = channels.find((c) => c.id === m.voice);
                return (
                  <li key={m.user_id}>
                    <button type="button" onClick={() => setOpen(m.user_id)}
                      className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1.5 text-left hover:bg-emerald-950 ${status === "offline" ? "opacity-60" : ""}`}>
                      <span className="relative">
                        <Avatar name={m.username} path={m.avatar_path} frame={m.frame} />
                        <span aria-label={status} className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border border-ink ${status === "online" ? "bg-emerald-400" : status === "idle" ? "bg-amber-400" : "bg-slate-500"}`} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold" style={{ color: role?.color }}>{m.username}{server.owner_id === m.user_id && " 👑"}</span>
                        {(voice || !m.verified || (role && role.kind !== "owner")) && (
                          <span className="block truncate text-[11px] text-muted">{!m.verified ? "Awaiting verification" : voice ? `🔊 ${voice.name}` : role?.name}</span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {shown.length === 0 && <p className="mt-4 text-sm text-muted">No members match.</p>}
      {member && <Profile {...{ me, server, member, roles, perms, rank, reload }} onClose={() => setOpen(null)} />}
    </div>
  );
}

export function Profile({ me, server, member, roles, perms, rank, reload, onClose }: {
  me: string; server: Server; member: Member; roles: Role[]; perms: number; rank: number; reload: () => void; onClose: () => void;
}) {
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const theirRank = server.owner_id === member.user_id ? 1000 : Math.max(0, ...roles.filter((r) => member.role_ids.includes(r.id)).map((r) => r.position));
  const below = member.user_id !== me && theirRank < rank;
  const has = (bit: number) => (perms & bit) !== 0;

  async function run(call: PromiseLike<{ error: { message: string } | null }>, done: string) {
    setError(""); setOk("");
    const { error } = await call;
    if (error) setError(friendly(error.message));
    else { setOk(done); reload(); }
  }
  const act = (action: string, done: string, extra: { reason?: string; minutes?: number } = {}) =>
    run(db().rpc("moderate", { s: server.id, u: member.user_id, action, ...extra }), done);
  const button = "btn-ghost !px-3 !py-2 !text-xs";

  return (
    <Modal title={`@${member.username}`} onClose={onClose}>
      <div className="flex items-center gap-3">
        <Avatar name={member.username} path={member.avatar_path} frame={member.frame} className="size-14 text-xl" />
        <div className="text-sm">
          <p className="chip">🏅 {rankName(member.xp)} · {member.xp} XP</p>
          <p className="mt-1 text-xs text-muted">Joined {formatTime(member.joined_at)} · {member.messages} messages</p>
          {member.timeout_until && new Date(member.timeout_until) > new Date() && <p className="text-xs text-amber-300">Timed out until {formatTime(member.timeout_until)}</p>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {roles.filter((r) => member.role_ids.includes(r.id)).map((r) => (
          <span key={r.id} className="rounded-full border px-2 py-0.5 text-xs font-bold" style={{ color: r.color, borderColor: r.color }}>{r.name}</span>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/u/${member.username}`} className={button}>View profile</Link>
        {member.user_id !== me && <Link href={`/messages/${member.username}`} className={button}>Message</Link>}
        {member.user_id !== me && (
          <button type="button" className={button} onClick={() => {
            const why = prompt(`Why are you reporting @${member.username}?`);
            if (why) run(db().rpc("report_in_server", { s: server.id, why, target: member.user_id }), "Report sent to the server's staff.");
          }}>Report</button>
        )}
      </div>
      {has(P.manageRoles) && (below || member.user_id === me) && roles.some((r) => r.kind !== "owner" && r.kind !== "member" && r.position < rank) && (
        <fieldset className="mt-4 border-t border-gold/20 pt-3">
          <legend className="text-xs font-bold uppercase text-muted">Roles</legend>
          {roles.filter((r) => r.kind !== "owner" && r.kind !== "member" && r.position < rank).map((r) => (
            <label key={r.id + member.role_ids.includes(r.id)} className="flex items-center gap-2 py-1 text-sm">
              <input type="checkbox" className="size-4 accent-emerald-500" defaultChecked={member.role_ids.includes(r.id)}
                onChange={(e) => run(db().rpc("set_role", { s: server.id, u: member.user_id, r: r.id, on_: e.target.checked }), "Roles updated.")} />
              <span style={{ color: r.color }}>{r.name}</span>
            </label>
          ))}
        </fieldset>
      )}
      {!member.verified && has(P.approve) && (
        <button type="button" className="btn-primary mt-4 w-full" onClick={() => run(db().rpc("approve_member", { s: server.id, u: member.user_id }), "Member verified.")}>Verify member</button>
      )}
      {below && (has(P.timeout) || has(P.kick) || has(P.ban)) && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-gold/20 pt-3">
          {has(P.timeout) && (member.timeout_until && new Date(member.timeout_until) > new Date()
            ? <button type="button" className={button} onClick={() => act("untimeout", "Timeout removed.")}>Remove timeout</button>
            : (
              <select aria-label="Timeout" className="field !w-auto !py-2 !text-xs" value=""
                onChange={(e) => e.target.value && act("timeout", "Member timed out.", { minutes: Number(e.target.value) })}>
                <option value="">Timeout…</option><option value="5">5 minutes</option><option value="60">1 hour</option><option value="1440">1 day</option><option value="10080">1 week</option>
              </select>
            ))}
          {has(P.kick) && <button type="button" className={`${button} !text-red-300`} onClick={async () => { if (confirm(`Kick @${member.username}?`)) { await act("kick", "Member kicked."); onClose(); } }}>Kick</button>}
          {has(P.ban) && <button type="button" className={`${button} !text-red-300`} onClick={async () => {
            const reason = prompt(`Ban @${member.username}? Write a reason (optional).`);
            if (reason !== null) { await act("ban", "Member banned.", { reason }); onClose(); }
          }}>Ban</button>}
        </div>
      )}
      <Notice error={error} ok={ok} />
    </Modal>
  );
}
