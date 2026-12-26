"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Banner, { type BannerLook } from "./Banner";
import { saveBanner } from "@/app/actions/appearance";
import type { FormState } from "@/app/actions/auth";
import { BANNERS } from "@/lib/cosmetics";
import { shrink } from "@/lib/shrink";

export default function BannerEditor({ initial }: { initial: BannerLook }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBanner, {});
  const [look, setLook] = useState(initial);
  const [source, setSource] = useState<"keep" | "upload" | "preset" | "reset">("keep");
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  // After saving, show what the server now holds.
  useEffect(() => { setLook(initial); setSource("keep"); setPreview(""); if (file.current) file.current.value = ""; }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function choose() {
    const box = file.current!;
    let chosen = box.files?.[0];
    setError("");
    if (!chosen) return;
    setBusy(true);
    try {
      // GIF and WebP are kept as they are so animations survive; other pictures are shrunk.
      if (!/^image\/(gif|webp)$/.test(chosen.type)) {
        chosen = await shrink(chosen, 1600);
        const list = new DataTransfer();
        list.items.add(chosen);
        box.files = list.files;
      }
      if (chosen.size > 1_500_000) throw new Error("big");
      setPreview(URL.createObjectURL(chosen));
      setSource("upload");
      setLook((l) => ({ ...l, banner_x: 50, banner_y: 50, banner_zoom: 100 }));
    } catch (e) {
      box.value = "";
      setError((e as Error).message === "big" ? "Animated banners must be under 1.5 MB." : "Could not use that picture.");
    } finally {
      setBusy(false);
    }
  }

  const hasImage = source === "upload" || (source === "keep" && Boolean(look.banner_path));
  const move = (key: "banner_x" | "banner_y" | "banner_zoom", value: number) => setLook((l) => ({ ...l, [key]: value }));
  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

  return (
    <form action={action} className="card mt-6 space-y-4">
      <h2 className="text-lg font-bold">Banner</h2>
      <div data-testid="banner-preview" className={`overflow-hidden rounded-xl border border-gold/30 ${hasImage ? "cursor-move touch-none" : ""}`}
        onPointerDown={(e) => { if (!hasImage) return; drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y;
          drag.current = { x: e.clientX, y: e.clientY };
          const box = e.currentTarget.getBoundingClientRect();
          setLook((l) => ({ ...l, banner_x: clamp(l.banner_x - (dx / box.width) * 100), banner_y: clamp(l.banner_y - (dy / box.height) * 100) }));
        }}>
        <Banner look={source === "upload" ? { ...look, banner_path: null, banner_preset: null } : look} src={source === "upload" ? preview : undefined} className="h-32 sm:h-44" />
      </div>
      {hasImage && (
        <div className="space-y-2 text-sm">
          <p className="text-xs text-muted">Drag the picture to reposition it, or use the sliders.</p>
          {([["banner_zoom", "Zoom (crop)", 100, 300, "zoom"], ["banner_x", "Left ↔ right", 0, 100, "x"], ["banner_y", "Up ↕ down", 0, 100, "y"]] as const).map(([key, label, min, max, name]) => (
            <label key={key} className="block">{label}
              <input type="range" name={name} min={min} max={max} value={look[key]} onChange={(e) => move(key, Number(e.target.value))} className="w-full accent-emerald-400" />
            </label>
          ))}
        </div>
      )}
      <label className="block text-sm">Upload a picture (JPG, PNG, or an animated GIF or WebP up to 1.5 MB)
        <input ref={file} type="file" name="file" accept="image/*" onChange={choose}
          className="field mt-1 !text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand file:px-3 file:py-2 file:font-bold file:text-ink" />
      </label>
      <fieldset>
        <legend className="text-sm">Or pick an animated design</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {Object.entries(BANNERS).map(([id, name]) => {
            const on = source === "preset" ? look.banner_preset === id : source === "keep" && !look.banner_path && look.banner_preset === id;
            return (
              <button key={id} type="button" aria-pressed={on} onClick={() => { setSource("preset"); setLook((l) => ({ ...l, banner_path: null, banner_preset: id })); }}
                className={`cursor-pointer overflow-hidden rounded-xl border-2 text-xs ${on ? "border-gold" : "border-transparent"}`}>
                <span className={`block h-12 banner-${id}`} />{name}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="effects" checked={look.banner_effects} onChange={(e) => setLook((l) => ({ ...l, banner_effects: e.target.checked }))} className="size-5 accent-emerald-500" />
        Moving light and particles
      </label>
      <input type="hidden" name="source" value={source} />
      <input type="hidden" name="preset" value={look.banner_preset ?? ""} />
      <p className="text-xs text-muted">Banners are public. Don&apos;t upload anything private.</p>
      {(error || state.error) && <p role="alert" className="text-sm text-red-400">{error || state.error}</p>}
      {state.message && <p role="status" className="text-sm text-emerald-400">{state.message}</p>}
      <div className="flex flex-wrap gap-3">
        <button disabled={pending || busy} className="btn-primary">{busy ? "Preparing…" : pending ? "Saving…" : "Save banner"}</button>
        <button type="submit" disabled={pending || busy} onClick={(e) => { (e.currentTarget.form!.elements.namedItem("source") as HTMLInputElement).value = "reset"; }} className="btn-ghost">Reset banner</button>
      </div>
    </form>
  );
}
