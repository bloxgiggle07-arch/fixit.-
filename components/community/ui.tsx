"use client";

import { useEffect, useState, type ReactNode } from "react";
import { db, assetUrl, type Attachment } from "@/lib/community";
import Icon from "@/components/Icon";

export function ServerIcon({ name, path, className = "size-12 text-lg" }: { name: string; path: string | null; className?: string }) {
  return path ? (
    <img src={assetUrl(path)} alt="" className={`shrink-0 rounded-2xl object-cover ${className}`} />
  ) : (
    <span aria-hidden className={`font-display inline-flex shrink-0 items-center justify-center rounded-2xl border border-gold/30 bg-gradient-to-br from-emerald-700 to-emerald-950 font-bold uppercase text-gold ${className}`}>
      {name.slice(0, 2)}
    </span>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="animate-page max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-gold/30 bg-panel p-5 sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="min-w-0 truncate text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer px-3 py-1 text-xl text-muted hover:text-white">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Notice({ error, ok }: { error?: string; ok?: string }) {
  if (error) return <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>;
  if (ok) return <p role="status" className="mt-2 text-sm text-emerald-400">{ok}</p>;
  return null;
}

export const Loading = () => (
  <div aria-label="Loading" role="status" className="space-y-3 p-4">
    <div className="skeleton h-10" /><div className="skeleton h-10 w-4/5" /><div className="skeleton h-10 w-3/5" />
  </div>
);

/** Private files: the link is signed for this viewer, and only works if they may see the message. */
export function Files({ bucket, files }: { bucket: string; files: Attachment[] }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = files.map((f) => f.path).join();
  useEffect(() => {
    if (!key) return;
    db().storage.from(bucket).createSignedUrls(key.split(","), 3600).then(({ data }) =>
      setUrls(Object.fromEntries((data ?? []).map((d) => [d.path ?? "", d.signedUrl ?? ""]))));
  }, [bucket, key]);
  return (
    <div className="mt-1 flex flex-col items-start gap-2">
      {files.map((f) => {
        const url = urls[f.path];
        if (f.type.startsWith("image/")) {
          return url ? (
            <a key={f.path} href={url} target="_blank" rel="noreferrer">
              <img src={url} alt={f.name} className="max-h-60 max-w-full rounded-xl border border-gold/20" />
            </a>
          ) : <span key={f.path} className="skeleton h-32 w-48" />;
        }
        return (
          <a key={f.path} href={url || undefined} target="_blank" rel="noreferrer" download={f.name}
            className="flex max-w-full items-center gap-2 rounded-xl border border-gold/25 bg-ink/60 px-3 py-2 text-sm hover:border-brand">
            <Icon name="Study" /> <span className="truncate">{f.name}</span>
            <span className="shrink-0 text-xs text-muted">{Math.ceil(f.size / 1024)} KB</span>
          </a>
        );
      })}
    </div>
  );
}
