"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export default function MobileMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Menu"
        className="rounded-xl border border-line px-3 py-1.5 text-lg text-gold active:scale-90"
      >
        {open ? "✕" : "☰"}
      </button>
      {open && (
        <div
          onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}
          className="animate-rise absolute inset-x-0 top-16 flex max-h-[calc(100dvh-8rem)] flex-col gap-3 overflow-y-auto border-b border-gold/30 bg-ink p-5 shadow-2xl"
        >
          {children}
        </div>
      )}
    </div>
  );
}
