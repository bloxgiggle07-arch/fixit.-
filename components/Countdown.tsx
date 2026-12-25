"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function Countdown({ end }: { end: string }) {
  const [left, setLeft] = useState<number | null>(null);
  const router = useRouter();

  useEffect(() => {
    let done = false;
    const tick = () => {
      const ms = Math.max(0, Date.parse(end) - Date.now());
      setLeft(Math.floor(ms / 1000));
      if (!ms && !done) { done = true; setTimeout(() => router.refresh(), 3000); }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [end, router]);

  const parts = left === null ? [null, null, null, null]
    : [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];

  return (
    <div role="timer" aria-label="Time left this week" className="mt-5 grid grid-cols-4 gap-2 text-center">
      {["days", "hours", "mins", "secs"].map((label, i) => (
        <div key={label} className="rounded-xl border border-gold/30 bg-ink/60 py-3">
          <b className="font-display block text-2xl text-gold sm:text-4xl">{parts[i] === null ? "–" : String(parts[i]).padStart(2, "0")}</b>
          <span className="text-xs text-muted">{label}</span>
        </div>
      ))}
    </div>
  );
}
