"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

export default function BottomNav({ username }: { username?: string }) {
  const path = usePathname();
  const items = [
    { href: "/", label: "Home", icon: "home" },
    { href: "/problems", label: "Explore", icon: "compass" },
    { href: "/problems/new", label: "Post", icon: "plus" },
    { href: "/servers", label: "Servers", icon: "people" },
    { href: username ? "/messages" : "/leaderboard", label: username ? "Chat" : "Ranks", icon: username ? "chat" : "trophy" },
    { href: username ? `/u/${username}` : "/login", label: username ? "Me" : "Log in", icon: "user" },
  ];

  return (
    <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-20 border-t border-gold/20 bg-ink/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden">
      <ul className="grid grid-cols-6">
        {items.map((item) => {
          const active = item.href === "/servers" ? path.startsWith("/s/") || path.startsWith("/servers") : path === item.href;
          const post = item.icon === "plus";
          return (
            <li key={item.label}>
              <Link href={item.href} aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition active:scale-90 ${active ? "text-brand" : "text-muted"}`}>
                <span className={post ? "-mt-6 rounded-full border border-gold/60 bg-gradient-to-br from-emerald-400 to-emerald-700 p-3 text-ink shadow-[0_0_24px_rgba(52,211,153,0.55)]" : active ? "drop-shadow-[0_0_8px_rgba(52,211,153,0.9)]" : ""}>
                  <Icon name={item.icon} className="size-5" />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
