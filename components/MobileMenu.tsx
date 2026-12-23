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
        className="rounded-lg border border-line px-3 py-2"
      >
        {open ? "✕" : "☰"}
      </button>
      {open && (
        <div
          onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}
          className="animate-rise absolute inset-x-0 top-16 flex flex-col gap-3 border-b border-line bg-ink p-5"
        >
          {children}
        </div>
      )}
    </div>
  );
}
