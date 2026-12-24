"use client";

import { useState } from "react";

export default function ShareButton({ title }: { title: string }) {
  const [note, setNote] = useState("");

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      setNote("Link copied");
    } catch (error) {
      if ((error as Error).name !== "AbortError") setNote("Copy the address from your browser");
    }
  }

  return (
    <div>
      <button type="button" onClick={share} className="btn-ghost !px-3 !py-2">↗ Share</button>
      {note && <p role="status" className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}
