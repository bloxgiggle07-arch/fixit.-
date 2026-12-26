import Link from "next/link";
import Avatar from "./Avatar";
import TrustedBadge from "./TrustedBadge";
import { levelTitle } from "@/lib/cosmetics";

export type Member = {
  id: string; username: string; avatar_path: string | null; frame: string | null; level: number;
  is_trusted: boolean; my_status: string | null;
};

export default function MemberRow({ member, children }: { member: Member; children?: React.ReactNode }) {
  return (
    <div data-member={member.username} className="card flex flex-wrap items-center gap-3 !p-3">
      <Avatar name={member.username} path={member.avatar_path} frame={member.frame} className="size-11" />
      <div className="min-w-0 flex-1">
        <Link href={`/u/${member.username}`} className="block truncate font-bold hover:text-brand">
          @{member.username}<TrustedBadge show={member.is_trusted} compact />
        </Link>
        <span className="text-xs text-muted">Level {member.level} · {levelTitle(member.level)}</span>
      </div>
      <div className="flex flex-wrap items-start gap-2">{children}</div>
    </div>
  );
}
