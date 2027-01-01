"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

export default function MobileMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="lg:hidden">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu"
        className="flex size-11 cursor-pointer items-center justify-center rounded-full text-fg transition hover:bg-white/5 active:scale-90">
        <Icon name={open ? "close" : "menu"} />
      </button>
      {open && (
        <div onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}
          className="animate-pop absolute inset-x-0 top-[calc(100%+0.5rem)] flex max-h-[calc(100dvh-11rem)] flex-col gap-1 overflow-y-auto rounded-3xl border border-line bg-panel p-3 shadow-[0_30px_60px_-20px_#000]">
          {children}
        </div>
      )}
    </div>
  );
}
