"use client";

import { useEffect, useState } from "react";

const NOISE = "ABCDEFGHIKLMNOPRSTUVXYZ0123456789#%&*<>/";

/** Scrambled letters that settle into the words, left to right. The real text is always what's read aloud. */
export default function Decode({ text, className = "" }: { text: string; className?: string }) {
  const [shown, setShown] = useState(text);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Wait for the opening logo to clear, if it is playing.
    const wait = document.documentElement.classList.contains("booted") ? 0 : 1100;
    let timer: ReturnType<typeof setInterval>;
    const start = setTimeout(() => {
      let step = 0;
      timer = setInterval(() => {
        const done = Math.floor(++step / 2);
        setShown([...text].map((c, i) => (i < done || c === " " ? c : NOISE[Math.floor(Math.random() * NOISE.length)])).join(""));
        if (done >= text.length) clearInterval(timer);
      }, 32);
    }, wait);
    return () => { clearTimeout(start); clearInterval(timer); setShown(text); };
  }, [text]);

  return (
    <span className="relative block">
      {/* Holds the space so nothing jumps while the letters change. */}
      <span className={`block ${shown === text ? className : "invisible"}`}>{text}</span>
      {shown !== text && <span aria-hidden className={`absolute inset-0 overflow-hidden whitespace-nowrap ${className}`}>{shown}</span>}
    </span>
  );
}
