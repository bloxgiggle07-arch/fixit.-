"use client";

import { startTransition, useActionState, useState } from "react";
import Avatar from "./Avatar";
import DecoratedName from "./DecoratedName";
import XpBar from "./XpBar";
import { saveLook } from "@/app/actions/appearance";
import type { FormState } from "@/app/actions/auth";
import { RARITY, THEMES, themeStyle, type Collectible, type ThemeId } from "@/lib/cosmetics";

export type Look = { theme: string; custom_accent: string | null; frame: string | null; card_frame: string | null; decoration: string | null; favourites: string[] };

export default function LookForm({ initial, items, owned, badges, user }: {
  initial: Look; items: Collectible[]; owned: string[]; badges: string[];
  user: { username: string; avatar_path: string | null; xp: number; level: number };
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveLook, {});
  const [look, setLook] = useState(initial);
  const [custom, setCustom] = useState(Boolean(initial.custom_accent));
  const [accent, setAccent] = useState(initial.custom_accent ?? THEMES[initial.theme as ThemeId].accent);
  const has = new Set(owned);
  const set = (changes: Partial<Look>) => setLook((l) => ({ ...l, ...changes }));
  const favourite = (id: string, on: boolean) =>
    set({ favourites: on ? [...look.favourites, id] : look.favourites.filter((f) => f !== id) });

  // Submitted by hand so React keeps every choice on screen after saving.
  return (
    <form onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }} className="mt-6 space-y-6">
      <div data-testid="look-preview" className="themed sticky top-16 z-10" style={themeStyle(look.theme, custom ? accent : null)}>
        <div className="card flex items-center gap-4 !p-4 !backdrop-blur-xl">
          <Avatar name={user.username} path={user.avatar_path} frame={look.frame} className="size-16 text-2xl" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-extrabold"><DecoratedName name={user.username} decoration={look.decoration} /></p>
            <XpBar xp={user.xp} level={user.level} />
          </div>
        </div>
      </div>

      <fieldset className="card">
        <legend className="font-display px-2 font-bold text-gold">Theme</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {Object.entries(THEMES).map(([id, t]) => {
            const locked = "needs" in t && !badges.includes(t.needs);
            return (
              <label key={id} className={`cursor-pointer rounded-xl border-2 p-2 text-center text-xs ${look.theme === id ? "border-white" : "border-transparent"} ${locked ? "cursor-not-allowed opacity-45" : ""}`}>
                <input type="radio" name="theme" value={id} checked={look.theme === id} disabled={locked} className="sr-only"
                  onChange={() => { set({ theme: id }); if (!custom) setAccent(t.accent); }} />
                <span className="mx-auto block h-9 w-full rounded-lg" style={{ background: `linear-gradient(135deg, ${t.base}, ${t.accent}, ${t.second})` }} />
                <span className="mt-1 block">{t.name}</span>
                {locked && <span className="block text-[10px] text-gold">Unlock: {"needs" in t && t.needs}</span>}
              </label>
            );
          })}
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input type="checkbox" name="custom" checked={custom} onChange={(e) => setCustom(e.target.checked)} className="size-5 accent-emerald-500" />
          Use my own accent colour
        </label>
        <input type="color" name="accent" aria-label="Accent colour" value={accent} onChange={(e) => { setAccent(e.target.value); setCustom(true); }} className="mt-2 h-11 w-24 cursor-pointer rounded-lg bg-transparent" />
      </fieldset>

      {(["card_frame", "frame", "decoration"] as const).filter((kind) => kind !== "card_frame" || items.some((i) => i.kind === "card")).map((kind) => (
        <fieldset key={kind} className="card">
          <legend className="font-display px-2 font-bold text-gold">{kind === "card_frame" ? "Profile card frame" : kind === "frame" ? "Avatar frame" : "Name decoration"}</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {[null, ...items.filter((i) => i.kind === (kind === "card_frame" ? "card" : kind))].map((i) => {
              const locked = i !== null && !has.has(i.id);
              const on = look[kind] === (i?.id ?? null);
              return (
                <label key={i?.id ?? "none"} data-choice={i?.id ?? `no-${kind}`} title={i?.description}
                  className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 p-2 text-center text-xs ${on ? "border-white bg-white/5" : "border-transparent"} ${locked ? "cursor-not-allowed opacity-45" : ""}`}>
                  <input type="radio" name={kind} value={i?.id ?? ""} checked={on} disabled={locked} onChange={() => set({ [kind]: i?.id ?? null })} className="sr-only" />
                  {kind === "card_frame" && i && <img src={`/card-frames/${i.id}.webp`} alt="" className="h-24 w-auto" />}
                  {kind === "frame" && <span className="flex h-14 items-center"><Avatar name={user.username} path={user.avatar_path} frame={i?.id} className="size-10" /></span>}
                  <span className="font-bold">{i?.name ?? "None"}</span>
                  {i && <span style={{ color: RARITY[i.rarity] }} className="capitalize">{i.rarity}</span>}
                  {locked && <span className="text-[10px] text-muted">{i!.description}</span>}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      <fieldset className="card">
        <legend className="font-display px-2 font-bold text-gold">Showcase ({look.favourites.length}/6)</legend>
        {owned.length === 0 && <p className="text-sm text-muted">Unlock collectibles to show them off.</p>}
        <div className="grid grid-cols-2 gap-2">
          {items.filter((i) => has.has(i.id)).map((i) => {
            const on = look.favourites.includes(i.id);
            return (
              <label key={i.id} className="flex items-center gap-2 py-1 text-sm">
                <input type="checkbox" name="favourite" value={i.id} checked={on} disabled={!on && look.favourites.length >= 6}
                  onChange={(e) => favourite(i.id, e.target.checked)} className="size-5 accent-emerald-500" />
                {i.name}
              </label>
            );
          })}
        </div>
      </fieldset>

      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      {state.message && <p role="status" className="text-sm text-emerald-400">{state.message}</p>}
      <button disabled={pending} className="btn-primary w-full">{pending ? "Saving…" : "Save look"}</button>
    </form>
  );
}
