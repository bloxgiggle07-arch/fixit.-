"use client";

import { useEffect, useState } from "react";
import type { Attachment } from "@/lib/dm";
import { createClient } from "@/lib/supabase/client";
import Icon from "./Icon";

/** Private files: the link is signed for this viewer, and only works if they may see the message. */
export default function Files({ bucket, files }: { bucket: string; files: Attachment[] }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = files.map((f) => f.path).join();
  useEffect(() => {
    if (!key) return;
    createClient().storage.from(bucket).createSignedUrls(key.split(","), 3600).then(({ data }) =>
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
