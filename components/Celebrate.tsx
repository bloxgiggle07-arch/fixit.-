"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { levelTitle } from "@/lib/cosmetics";

type Win = { id: string; type: "level_up" | "reward"; detail: string };
const KEY = "fixit:celebrated";
const seen = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };

/** Full-screen moment for a new level or badge. Shows each one once on this device. */
export default function Celebrate({ userId }: { userId: string }) {
  const [wins, setWins] = useState<Win[]>([]);
  const path = usePathname();

  const check = useCallback(async () => {
    const { data } = await createClient().from("notifications").select("id, type, detail")
      .eq("user_id", userId).in("type", ["level_up", "reward"]).is("read_at", null)
      .gt("created_at", new Date(Date.now() - 86_400_000).toISOString()).order("created_at").limit(20);
    const old = new Set(seen());
    const fresh = ((data ?? []) as Win[]).filter((w) => !old.has(w.id));
    if (!fresh.length) return;
    setWins((now) => [...now, ...fresh.filter((w) => !now.some((n) => n.id === w.id))]);
  }, [userId]);

  // Remembered only once it has been closed, so a reload halfway through doesn't swallow it.
  const close = useCallback(() => {
    setWins((now) => {
      try { localStorage.setItem(KEY, JSON.stringify([...new Set([...seen(), ...now.map((w) => w.id)])].slice(-100))); } catch {}
      return [];
    });
  }, []);

  useEffect(() => { check(); }, [path, check]);
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`wins:${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, check)
      .subscribe();
    const timer = setInterval(() => document.visibilityState === "visible" && check(), 20_000);
    return () => { clearInterval(timer); supabase.removeChannel(channel); };
  }, [userId, check]);

  const open = wins.length > 0;
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    const timer = setTimeout(close, 8000);
    document.addEventListener("keydown", key);
    return () => { clearTimeout(timer); document.removeEventListener("keydown", key); };
  }, [open, wins.length, close]);

  if (!open) return null;
  // Several levels at once show as the highest one.
  const level = Math.max(0, ...wins.filter((w) => w.type === "level_up").map((w) => Number(w.detail)));
  const rewards = wins.filter((w) => w.type === "reward").map((w) => w.detail);

  return (
    <div role="dialog" aria-modal="true" aria-label="Congratulations" onClick={close} className="win fixed inset-0 z-50 flex items-center justify-center overflow-hidden p-6 text-center">
      <div aria-hidden className="win-rays" />
      {Array.from({ length: 28 }, (_, i) => (
        <span key={i} aria-hidden className="confetti" style={{
          left: `${(i * 37 + 4) % 100}%`, animationDelay: `${(i % 9) * 0.12}s`, animationDuration: `${2.2 + (i % 5) * 0.35}s`,
          background: ["#34d399", "#c9a646", "#a7f3d0", "#f3e2a4"][i % 4],
        }} />
      ))}
      <div className="relative">
        <div className="win-medal font-display mx-auto flex size-36 items-center justify-center rounded-full text-5xl font-bold text-ink">{level || "★"}</div>
        <h2 className="mt-6 text-3xl font-bold">{level ? `Level ${level}` : "Unlocked"}</h2>
        {level > 0 && <p className="mt-1 text-lg text-gold">{levelTitle(level)}</p>}
        {rewards.length > 0 && (
          <ul className="mt-4 flex flex-wrap justify-center gap-2">
            {rewards.slice(0, 6).map((r) => <li key={r} className="chip-gold !text-sm">{r}</li>)}
          </ul>
        )}
        <button type="button" data-celebrate-close autoFocus onClick={close} className="btn-primary mt-8">Nice!</button>
      </div>
    </div>
  );
}
