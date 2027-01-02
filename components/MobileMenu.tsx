"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import Grabber from "./Grabber";
import Icon from "./Icon";
import { useSwipeDown } from "./useSwipeDown";

export default function MobileMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const sheet = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const swipe = useSwipeDown(sheet, close);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = ""; };
  }, [open, close]);

  return (
    <div className="lg:hidden">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu"
        className="flex size-11 cursor-pointer items-center justify-center rounded-full text-fg transition hover:bg-white/5 active:scale-90">
        <Icon name="menu" />
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-40 lg:hidden">
          <div aria-hidden onClick={close} data-backdrop className="animate-fade absolute inset-0 bg-[#030a07]/70" />
          <div ref={sheet} role="dialog" aria-label="Menu" onClick={(e) => (e.target as HTMLElement).closest("a") && close()}
            className="animate-sheet absolute inset-x-0 bottom-0 mx-auto flex max-h-[85dvh] max-w-md flex-col rounded-t-[2rem] border border-b-0 border-line bg-panel px-3 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-30px_60px_-20px_#000]">
            <Grabber {...swipe} />
            <div className="flex min-h-0 flex-col gap-1 overflow-y-auto overscroll-contain">{children}</div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
