"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [["/owner", "Overview"], ["/owner/users", "Members"], ["/owner/reports", "Reports"], ["/owner/competitions", "Competitions"], ["/owner/logs", "Logs"]];

export default function OwnerNav() {
  const path = usePathname();
  return (
    <nav aria-label="Dashboard" className="tabs mt-4">
      {tabs.map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
          className="tab">{label}</Link>
      ))}
    </nav>
  );
}
