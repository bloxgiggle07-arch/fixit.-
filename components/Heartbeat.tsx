"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

/** Records that this member is online. Who can see it is decided by their privacy setting. */
export default function Heartbeat() {
  useEffect(() => {
    const supabase = createClient();
    const beat = () => { if (document.visibilityState === "visible") supabase.rpc("heartbeat").then(() => {}); };
    beat();
    const timer = setInterval(beat, 60_000);
    document.addEventListener("visibilitychange", beat);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", beat); };
  }, []);
  return null;
}
