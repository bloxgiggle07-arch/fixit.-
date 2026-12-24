"use client";

import { useEffect, useRef, useState } from "react";

// Shrinks the picture on the phone before upload. Redrawing it also removes hidden location data.
async function shrink(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // transparent PNGs would otherwise turn black
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.8, 0.6, 0.4]) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= 1_000_000) return new File([blob], "photo.jpg", { type: "image/jpeg" });
  }
  throw new Error("too large");
}

export default function PhotoInput({ current, resetKey, onBusy }: {
  current?: string;
  resetKey: unknown;
  onBusy: (busy: boolean) => void;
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
      const small = await shrink(file);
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
        Photo (optional)
        <input ref={input} type="file" name="photo" accept="image/*" onChange={choose}
          className="field mt-1 !text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand file:px-3 file:py-2 file:font-semibold file:text-white" />
      </label>
      <p className="mt-1 text-xs text-muted">Everyone can see it. Don&apos;t include faces, addresses or documents.</p>
      {error && <p role="alert" className="mt-2 text-red-400">{error}</p>}
      {shown && <img src={shown} alt="Selected photo" className="mt-3 max-h-64 rounded-xl border border-line" />}
      {current && (
        <label className="mt-3 flex items-center gap-2">
          <input type="checkbox" name="remove_photo" className="size-4 accent-violet-500" /> Remove current photo
        </label>
      )}
    </div>
  );
}
