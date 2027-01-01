"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

const LINKS = [
  ["/problems", "Problems", "compass"],
  ["/weekly", "Weekly", "trophy"],
  ["/activity", "Activity", "spark"],
  ["/helpers", "Helpers", "shield"],
  ["/leaderboard", "Leaderboard", "star"],
] as const;

export default function NavLinks({ menu = false }: { menu?: boolean }) {
  const path = usePathname();
  return LINKS.map(([href, label, icon]) => (
    <Link key={href} href={href} aria-current={path === href || path.startsWith(`${href}/`) ? "page" : undefined}
      className={menu ? "menu-item" : "nav-link"}>
      {menu && <Icon name={icon} className="size-5 text-brand" />}
      {label}
    </Link>
  ));
}
