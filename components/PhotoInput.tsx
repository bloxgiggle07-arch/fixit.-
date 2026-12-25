"use client";

import { useEffect, useRef, useState } from "react";
import { shrink } from "@/lib/shrink";

export default function PhotoInput({ current, resetKey, onBusy, name = "photo", label = "Photo (optional)", maxSide = 1600, removeName = "remove_photo", note = true }: {
  current?: string;
  resetKey: unknown;
  onBusy: (busy: boolean) => void;
  name?: string;
  label?: string;
  maxSide?: number;
  removeName?: string;
  note?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");

  // The browser empties the file box after each submit, so clear the preview too.
  useEffect(() => setPreview(""), [resetKey]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function choose() {
    const box = input.current!;
    const file = box.files?.[0];
    setError("");
    setPreview("");
    if (!file) return;
    onBusy(true);
    try {
      const small = await shrink(file, maxSide);
      const list = new DataTransfer();
      list.items.add(small);
      box.files = list.files;
      setPreview(URL.createObjectURL(small));
    } catch {
      box.value = "";
      setError("Could not use that picture. Try another JPG or PNG.");
    } finally {
      onBusy(false);
    }
  }

  const shown = preview || current;
  return (
    <div className="text-sm">
      <label className="block">
        {label}
        <input ref={input} type="file" name={name} accept="image/*" onChange={choose}
          className="field mt-1 !text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand file:px-3 file:py-2 file:font-bold file:text-ink" />
      </label>
      {note && <p className="mt-1 text-xs text-muted">Everyone can see it. Don&apos;t include faces, addresses or documents.</p>}
      {error && <p role="alert" className="mt-2 text-red-400">{error}</p>}
      {shown && <img src={shown} alt={`Selected ${name}`} className="mt-3 max-h-64 rounded-xl border border-line" />}
      {current && (
        <label className="mt-3 flex items-center gap-2">
          <input type="checkbox" name={removeName} className="size-4 accent-emerald-500" /> Remove current picture
        </label>
      )}
    </div>
  );
}
