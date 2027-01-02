import { catStyle } from "@/lib/categories";

// Two-tone drawings on a 64×64 grid: a soft fill with a crisp outline, in the topic's colour.
const soft = { fill: "currentColor", fillOpacity: 0.22 };
const art: Record<string, React.ReactNode> = {
  Home: <><path d="M12 30v24h40V30L32 14z" {...soft} /><path d="M7 33L32 12l25 21M12 29v25h40V29" /><path d="M26 54V40h12v14" /><path d="M44 21v-8h6v13" /><path d="M18 36h5v5h-5zM41 36h5v5h-5z" /></>,
  Tech: <><rect x="12" y="14" width="40" height="28" rx="4" {...soft} /><rect x="12" y="14" width="40" height="28" rx="4" /><path d="M5 50h54l-4-8H9zM27 46h10" /><path d="M25 23l-6 5 6 5M39 23l6 5-6 5M35 21l-6 14" /></>,
  Study: <><path d="M32 22c-6-5-15-5-23-3v30c8-2 17-2 23 3 6-5 15-5 23-3V19c-8-2-17-2-23 3z" {...soft} /><path d="M32 22c-6-5-15-5-23-3v30c8-2 17-2 23 3 6-5 15-5 23-3V19c-8-2-17-2-23 3zM32 22v30" /><path d="M15 28c4-1 8 0 11 1M15 36c4-1 8 0 11 1M38 29c3-1 7-2 11-1" /><path d="M32 5v7M22 9l3 4M42 9l-3 4" /></>,
  Money: <><circle cx="27" cy="37" r="18" {...soft} /><circle cx="27" cy="37" r="18" /><path d="M21 29h13M21 35h13M21 29c10 0 10 12 0 12l10 8" /><path d="M36 14a13 13 0 0117 17M49 10v8M53 14h-8" /></>,
  Health: <><path d="M32 54S9 40 9 24a12 12 0 0123-6 12 12 0 0123 6c0 16-23 30-23 30z" {...soft} /><path d="M32 54S9 40 9 24a12 12 0 0123-6 12 12 0 0123 6c0 16-23 30-23 30z" /><path d="M9 32h13l4-8 7 17 5-12 3 3h14" /></>,
  Travel: <><path d="M56 10L8 30l19 7 7 19z" {...soft} /><path d="M56 10L8 30l19 7 7 19zM27 37l29-27" /><path d="M7 50c6-1 10-4 12-8M12 57c5-1 9-3 12-7" strokeDasharray="3 5" /></>,
  Work: <><rect x="8" y="21" width="48" height="33" rx="6" {...soft} /><rect x="8" y="21" width="48" height="33" rx="6" /><path d="M23 21v-6a4 4 0 014-4h10a4 4 0 014 4v6M8 35c16 8 32 8 48 0" /><rect x="27" y="34" width="10" height="9" rx="2" /></>,
  Other: <><path d="M32 9a18 18 0 0110 33v6H22v-6a18 18 0 0110-33z" {...soft} /><path d="M32 9a18 18 0 0110 33v6H22v-6a18 18 0 0110-33zM24 55h16M27 48V36l-4-5M37 48V36l4-5M27 36h10" /><path d="M7 25h4M53 25h4M12 9l3 3M52 9l-3 3" /></>,
};

export default function CategoryArt({ name, className = "size-10" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden style={catStyle(name)} className={`shrink-0 text-[var(--cat)] ${className}`}
      fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      {art[name] ?? art.Other}
    </svg>
  );
}
