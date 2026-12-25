"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [["/owner", "Overview"], ["/owner/users", "Members"], ["/owner/reports", "Reports"], ["/owner/competitions", "Competitions"], ["/owner/logs", "Logs"]];

export default function OwnerNav() {
  const path = usePathname();
  return (
    <nav aria-label="Dashboard" className="mt-4 flex gap-2 overflow-x-auto pb-1">
      {tabs.map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
          className={`chip shrink-0 !px-4 !py-2 ${path === href ? "!border-gold !text-gold" : ""}`}>{label}</Link>
      ))}
    </nav>
  );
}
