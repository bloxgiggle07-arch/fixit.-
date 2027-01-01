"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/** Desktop dropdown under your picture. */
export default function AccountMenu({ trigger, children }: { trigger: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Account"
        className="flex cursor-pointer items-center rounded-full p-0.5 transition hover:shadow-[0_0_0_3px_rgba(52,211,153,0.3)] active:scale-95">
        {trigger}
      </button>
      {open && (
        <div onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}
          className="animate-pop absolute right-0 top-[calc(100%+0.75rem)] w-64 origin-top-right rounded-3xl border border-line bg-panel p-2 shadow-[0_30px_60px_-20px_#000]">
          {children}
        </div>
      )}
    </div>
  );
}
