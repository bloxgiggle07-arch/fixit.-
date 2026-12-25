"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

/** Re-reads the page from the server when a row is added, and every so often as a backup. */
export default function LiveRefresh({ table, seconds = 20 }: { table: "messages" | "activity"; seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`refresh-${table}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table }, () => router.refresh())
      .subscribe();
    const timer = setInterval(() => document.visibilityState === "visible" && router.refresh(), seconds * 1000);
    return () => { clearInterval(timer); supabase.removeChannel(channel); };
  }, [table, seconds, router]);
  return null;
}
