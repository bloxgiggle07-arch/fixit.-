"use client";

import { useCallback, useEffect, useState } from "react";
import { db, type Access, type Category, type Channel, type Emoji, type Member, type Role, type Server } from "@/lib/community";

export type ServerData = {
  server: Server; access: Access; categories: Category[]; channels: Channel[]; roles: Role[]; members: Member[];
  emojis: Emoji[]; unread: Set<string>; membership: { verified: boolean } | null;
};

/** Everything about one server that this user is allowed to see, refreshed regularly. */
export function useServer(id: string, me: string) {
  const [data, setData] = useState<ServerData | null>(null);
  const [gone, setGone] = useState(false);

  const reload = useCallback(async () => {
    const supabase = db();
    const [server, mine] = await Promise.all([
      supabase.from("servers").select("*").eq("id", id).maybeSingle(),
      supabase.from("server_members").select("verified").eq("server_id", id).eq("user_id", me).maybeSingle(),
    ]);
    if (server.error || mine.error) return;
    if (!server.data || !mine.data) return setGone(true);
    const [access, categories, channels, roles, members, emojis, unread] = await Promise.all([
      supabase.rpc("my_access", { s: id }),
      supabase.from("server_categories").select("id, name, position").eq("server_id", id).order("position"),
      supabase.from("channels").select("*").eq("server_id", id).order("position").order("created_at"),
      supabase.from("server_roles").select("id, name, color, position, perms, kind").eq("server_id", id).order("position", { ascending: false }),
      supabase.rpc("member_list", { s: id }),
      supabase.from("server_emojis").select("id, name, kind, collection, path").eq("server_id", id).order("name"),
      supabase.rpc("unread_in", { s: id }),
    ]);
    if (access.error || channels.error) return;
    setData({
      server: server.data, membership: mine.data, access: access.data as Access,
      categories: categories.data ?? [], channels: channels.data ?? [], roles: roles.data ?? [],
      members: (members.data ?? []) as Member[], emojis: (emojis.data ?? []) as Emoji[],
      unread: new Set((unread.data ?? []) as string[]),
    });
    setGone(false);
  }, [id, me]);

  useEffect(() => {
    reload();
    const timer = setInterval(() => document.visibilityState === "visible" && reload(), 7000);
    return () => clearInterval(timer);
  }, [reload]);

  return { data, gone, reload };
}
