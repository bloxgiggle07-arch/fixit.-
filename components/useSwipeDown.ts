"use client";

import { useRef } from "react";

/** Drag a sheet's handle downwards to close it. Spread the result on the handle. */
export function useSwipeDown(sheet: React.RefObject<HTMLElement | null>, close: () => void) {
  const start = useRef<number | null>(null);
  const move = (y: number) => { if (sheet.current) sheet.current.style.translate = y ? `0 ${y}px` : ""; };
  const end = (e: React.PointerEvent) => {
    if (start.current === null) return;
    const far = e.clientY - start.current > 80;
    start.current = null;
    move(0);
    if (far) close();
  };
  return {
    onPointerDown: (e: React.PointerEvent) => { start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: React.PointerEvent) => { if (start.current !== null) move(Math.max(0, e.clientY - start.current)); },
    onPointerUp: end,
    onPointerCancel: () => { start.current = null; move(0); },
  };
}
