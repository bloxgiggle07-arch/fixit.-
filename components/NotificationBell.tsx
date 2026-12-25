"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Icon from "./Icon";

export default function NotificationBell({ userId, initial }: { userId: string; initial: number }) {
  const [count, setCount] = useState(initial);
  const [toast, setToast] = useState(false);
  const last = useRef(initial);
  const path = usePathname();
  const router = useRouter();
  const pathRef = useRef(path);
  pathRef.current = path;

  const refresh = useCallback(async () => {
    const { count: unread, error } = await createClient().from("notifications")
      .select("id", { count: "exact", head: true }).is("read_at", null);
    if (error || unread === null) return;
    if (unread > last.current) {
      setToast(true);
      if (pathRef.current === "/notifications") router.refresh();
    }
    last.current = unread;
    setCount(unread);
  }, [router]);

  useEffect(() => { last.current = initial; setCount(initial); }, [initial]);
  useEffect(() => { refresh(); }, [path, refresh]);

  // Live updates from Supabase Realtime, with a regular check as a backup for weak networks.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`notifications:${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, refresh)
      .subscribe();
    const visible = () => document.visibilityState === "visible" && refresh();
    const timer = setInterval(visible, 30_000);
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(false), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <>
      <Link href="/notifications" aria-label={`Notifications, ${count} unread`}
        className="relative rounded-xl border border-line p-2 text-gold transition hover:border-brand active:scale-90">
        <Icon name="bell" className={`size-5 ${count ? "animate-ring" : ""}`} />
        {count > 0 && (
          <span data-testid="unread" className="absolute -right-2 -top-2 min-w-5 rounded-full bg-brand px-1 text-center text-[11px] font-black leading-5 text-ink shadow-[0_0_12px_rgba(52,211,153,0.9)]">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>
      {toast && (
        <Link href="/notifications" role="status" onClick={() => setToast(false)}
          className="card animate-rise fixed inset-x-4 top-20 z-30 !border-brand/60 !bg-panel !p-4 text-center text-sm sm:left-auto sm:w-72">
          ✨ You have a new notification
        </Link>
      )}
    </>
  );
}
