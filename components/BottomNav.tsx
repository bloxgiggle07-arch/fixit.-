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
    { href: username ? "/messages" : "/leaderboard", label: username ? "Chat" : "Ranks", icon: username ? "chat" : "trophy" },
    { href: username ? `/u/${username}` : "/login", label: username ? "Me" : "Log in", icon: "user" },
  ];

  return (
    <nav aria-label="Quick links" style={{ viewTransitionName: "site-dock" }} className="fixed inset-x-2 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-20 md:hidden">
      <ul className="glass !bg-panel/95 mx-auto grid max-w-md grid-cols-5 rounded-full p-1.5 shadow-[0_18px_40px_-16px_#000]">
        {items.map((item) => {
          const active = path === item.href;
          const post = item.icon === "plus";
          return (
            <li key={item.label}>
              <Link href={item.href} aria-current={active ? "page" : undefined}
                className={`flex h-14 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-bold transition duration-200 active:scale-90 ${
                  post ? "bg-gradient-to-br from-brand to-emerald text-[#04140d] shadow-[0_0_22px_-4px_rgba(52,211,153,0.8)]"
                    : active ? "bg-brand/15 text-brand" : "text-muted"}`}>
                <Icon name={item.icon} className="size-5" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
