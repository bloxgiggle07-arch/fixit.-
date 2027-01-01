"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Icon from "./Icon";

const kinds = {
  notifications: { column: "user_id", href: "/notifications", icon: "bell", label: "Notifications", toast: "You have a new notification" },
  messages: { column: "recipient_id", href: "/messages", icon: "chat", label: "Messages", toast: "You have a new message" },
};

/** Header icon with a live unread counter. */
export default function LiveBadge({ kind, userId, initial }: { kind: keyof typeof kinds; userId: string; initial: number }) {
  const { column, href, icon, label, toast: message } = kinds[kind];
  const [count, setCount] = useState(initial);
  const [toast, setToast] = useState(false);
  const last = useRef(initial);
  const path = usePathname();
  const router = useRouter();
  const pathRef = useRef(path);
  pathRef.current = path;

  const refresh = useCallback(async () => {
    const { count: unread, error } = await createClient().from(kind)
      .select("id", { count: "exact", head: true }).eq(column, userId).is("read_at", null);
    if (error || unread === null) return;
    if (unread > last.current && !pathRef.current.startsWith(`${href}/`)) {
      setToast(true);
      if (pathRef.current === href) router.refresh();
    }
    last.current = unread;
    setCount(unread);
  }, [kind, column, userId, href, router]);

  useEffect(() => { last.current = initial; setCount(initial); }, [initial]);
  useEffect(() => { refresh(); }, [path, refresh]);

  // Live updates from Supabase Realtime, with a regular check as a backup for weak networks.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`badge-${kind}:${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: kind, filter: `${column}=eq.${userId}` }, refresh)
      .subscribe();
    const visible = () => document.visibilityState === "visible" && refresh();
    const timer = setInterval(visible, 20_000);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("fixit:read", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("fixit:read", refresh);
      supabase.removeChannel(channel);
    };
  }, [kind, column, userId, refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(false), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <>
      <Link href={href} aria-label={`${label}, ${count} unread`}
        className="relative flex size-11 items-center justify-center rounded-full text-fg transition hover:bg-white/5 hover:text-brand active:scale-90">
        <Icon name={icon} className={`size-5 ${count && kind === "notifications" ? "animate-ring" : ""}`} />
        {count > 0 && (
          <span data-testid={`unread-${kind}`} className="absolute right-0 top-0.5 min-w-5 rounded-full bg-brand px-1 text-center text-[11px] font-black leading-5 text-ink shadow-[0_0_12px_rgba(52,211,153,0.9)]">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>
      {toast && (
        <Link href={href} role="status" onClick={() => setToast(false)}
          className="card animate-pop fixed inset-x-4 top-24 z-30 !border-brand/60 !p-4 text-center text-sm font-semibold sm:left-auto sm:w-72">
          {message}
        </Link>
      )}
    </>
  );
}
