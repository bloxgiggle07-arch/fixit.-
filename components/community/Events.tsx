"use client";

import { useCallback, useEffect, useState } from "react";
import { db, friendly, P, type Member } from "@/lib/community";
import { formatTime } from "@/lib/time";
import { Loading, Notice } from "./ui";

type Event = { id: string; title: string; description: string; starts_at: string; event_rsvps: { user_id: string; status: string }[] };

export default function Events({ me, serverId, perms, members }: { me: string; serverId: string; perms: number; members: Member[] }) {
  const [events, setEvents] = useState<Event[] | null>(null);
  const [error, setError] = useState("");
  const manage = (perms & P.events) !== 0;

  const load = useCallback(async () => {
    const { data, error } = await db().from("server_events").select("id, title, description, starts_at, event_rsvps(user_id, status)")
      .eq("server_id", serverId).gte("starts_at", new Date(Date.now() - 6 * 3600_000).toISOString()).order("starts_at").limit(30);
    if (error) setError(friendly(error.message));
    else setEvents(data as Event[]);
  }, [serverId]);
  useEffect(() => { load(); const t = setInterval(load, 10_000); return () => clearInterval(t); }, [load]);

  async function run(call: PromiseLike<{ error: { message: string } | null }>) {
    setError("");
    const { error } = await call;
    if (error) setError(friendly(error.message));
    await load();
  }

  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
      <Notice error={error} />
      {events === null ? <Loading /> : events.length === 0 && <p className="card text-sm text-muted">No upcoming events.</p>}
      {events?.map((e) => {
        const mine = e.event_rsvps.find((r) => r.user_id === me)?.status;
        const going = e.event_rsvps.filter((r) => r.status === "going");
        return (
          <article key={e.id} className="card !p-4">
            <p className="text-xs font-bold text-brand">{formatTime(e.starts_at)} IST</p>
            <h3 className="break-words text-lg font-bold">{e.title}</h3>
            {e.description && <p className="whitespace-pre-wrap break-words text-sm text-muted">{e.description}</p>}
            <p className="mt-2 text-xs text-muted" title={going.map((r) => members.find((m) => m.user_id === r.user_id)?.username).join(", ")}>
              {going.length} going · {e.event_rsvps.length - going.length} maybe
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["going", "maybe"] as const).map((status) => (
                <button key={status} type="button" aria-pressed={mine === status}
                  className={`${mine === status ? "btn-primary" : "btn-ghost"} !px-3 !py-2 !text-xs`}
                  onClick={() => run(mine === status
                    ? db().from("event_rsvps").delete().eq("event_id", e.id).eq("user_id", me)
                    : mine ? db().from("event_rsvps").update({ status }).eq("event_id", e.id).eq("user_id", me)
                    : db().from("event_rsvps").insert({ event_id: e.id, status }))}>
                  {status === "going" ? "I'm going" : "Maybe"}
                </button>
              ))}
              {manage && <button type="button" className="btn-ghost !px-3 !py-2 !text-xs !text-red-300" onClick={() => confirm("Delete this event?") && run(db().from("server_events").delete().eq("id", e.id))}>Delete</button>}
            </div>
          </article>
        );
      })}
      <p className="text-xs text-muted">Members who RSVP get a reminder notification within an hour of the start.</p>
      {manage && (
        <form className="card space-y-3 !p-4" onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = new FormData(form);
          const when = new Date(String(f.get("when")));
          if (!(when > new Date())) return setError("Choose a time in the future.");
          run(db().from("server_events").insert({ server_id: serverId, title: String(f.get("title")), description: String(f.get("description")), starts_at: when.toISOString() })).then(() => form.reset());
        }}>
          <h3 className="font-bold">New event</h3>
          <input name="title" required minLength={2} maxLength={80} placeholder="Title" aria-label="Title" className="field" />
          <textarea name="description" maxLength={500} rows={2} placeholder="Description" aria-label="Description" className="field" />
          <input name="when" type="datetime-local" required aria-label="Date and time" className="field" />
          <button className="btn-primary w-full">Create event</button>
        </form>
      )}
    </div>
  );
}
