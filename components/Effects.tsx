"use client";

import { useEffect } from "react";

/** One listener for every card: a light that follows the pointer, and a line that traces the border once. */
export default function Effects() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cardOf = (e: Event) => (e.target as Element).closest?.<HTMLElement>(".card-hover");
    let lit: HTMLElement | null = null;

    function light(card: HTMLElement | null, e: PointerEvent) {
      if (lit && lit !== card) delete lit.dataset.lit;
      lit = card;
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - box.left}px`);
      card.style.setProperty("--my", `${e.clientY - box.top}px`);
      card.dataset.lit = "";
    }
    function trace(card: HTMLElement) {
      card.dataset.trace = "";
      setTimeout(() => delete card.dataset.trace, 1000);
    }
    const move = (e: PointerEvent) => light(cardOf(e) ?? null, e);
    const over = (e: PointerEvent) => {
      const card = cardOf(e);
      if (card && e.pointerType === "mouse" && !card.contains(e.relatedTarget as Node)) trace(card);
    };
    const down = (e: PointerEvent) => {
      const card = cardOf(e);
      if (card && e.pointerType !== "mouse") { light(card, e); trace(card); }
    };
    const up = (e: PointerEvent) => { if (e.pointerType !== "mouse" && lit) setTimeout(() => { if (lit) delete lit.dataset.lit; }, 400); };

    const options = { passive: true };
    document.addEventListener("pointermove", move, options);
    document.addEventListener("pointerover", over, options);
    document.addEventListener("pointerdown", down, options);
    document.addEventListener("pointerup", up, options);
    document.addEventListener("pointercancel", up, options);
    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
    };
  }, []);
  return null;
}
