"use client";

import { useSwipeDown } from "./useSwipeDown";
import Grabber from "./Grabber";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Avatar from "./Avatar";
import { follow, unfollow } from "@/app/actions/follow";
import { createClient } from "@/lib/supabase/client";
import { levelTitle } from "@/lib/cosmetics";

type Card = {
  id: string; username: string; avatar_path: string | null; frame: string | null; level: number; reputation: number; bio: string | null;
  followers: number; status: string | null; canFollow: boolean; self: boolean;
};

/** A username that opens a small profile card. Ctrl or middle click still opens the profile directly. */
export default function UserLink({ username, className = "hover:text-brand", children }: {
  username?: string; className?: string; children: React.ReactNode;
}) {
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const [card, setCard] = useState<Card | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const swipe = useSwipeDown(panel, () => setAt(null));
  const href = `/u/${username?.toLowerCase()}`;

  useEffect(() => setAt(null), [path]);
  useEffect(() => {
    if (!at) return;
    const away = (e: Event) => !panel.current?.contains(e.target as Node) && setAt(null);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setAt(null);
    const scrolled = () => window.innerWidth >= 640 && setAt(null);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", scrolled, { passive: true });
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); window.removeEventListener("scroll", scrolled); };
  }, [at]);

  async function load() {
    const supabase = createClient();
    const { data: user } = await supabase.from("profiles").select("id, username, avatar_path, frame, level, reputation, bio")
      .eq("username", username!.toLowerCase()).maybeSingle();
    if (!user) return setError("Couldn't load this member.");
    const [access, session] = await Promise.all([supabase.rpc("profile_access", { who: user.id }), supabase.auth.getSession()]);
    const me = session.data.session?.user.id;
    setCard({
      ...user, followers: access.data?.followers ?? 0, status: access.data?.status ?? null,
      canFollow: Boolean(me && access.data?.can_follow), self: me === user.id,
    });
  }

  function open(e: React.MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    const box = e.currentTarget.getBoundingClientRect();
    const below = box.bottom + 8;
    setAt({ top: below + 240 > window.innerHeight ? Math.max(8, box.top - 248) : below, left: Math.max(8, Math.min(box.left, window.innerWidth - 296)) });
    setError("");
    load();
  }

  async function toggle() {
    setBusy(true);
    const result = await (card!.status ? unfollow : follow)(card!.id);
    if (result.error) setError(result.error);
    else await load();
    setBusy(false);
  }

  return (
    <>
      <Link href={href} className={className} onClick={open} aria-haspopup="dialog">{children}</Link>
      {at && createPortal(
        <div ref={panel} role="dialog" aria-label={`@${username} profile card`} style={{ "--top": `${at.top}px`, "--left": `${at.left}px` } as React.CSSProperties}
          className="sm:animate-pop fixed inset-x-0 bottom-0 z-40 rounded-t-[2rem] border border-b-0 border-line bg-panel p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] max-sm:animate-sheet text-left text-sm text-fg shadow-[0_30px_70px_-20px_#000] sm:inset-x-auto sm:bottom-auto sm:rounded-3xl sm:border-b sm:pb-4 sm:left-[var(--left)] sm:top-[var(--top)] sm:w-72">
          <Grabber {...swipe} />
          {!card || card.username !== username?.toLowerCase() ? (
            <p className="text-muted">{error || "Loading…"}</p>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <Avatar name={card.username} path={card.avatar_path} frame={card.frame} className="size-14 text-xl" />
                <div className="min-w-0">
                  <p className="font-display truncate text-base font-bold">@{card.username}</p>
                  <p className="text-xs text-muted">Level {card.level} · {levelTitle(card.level)}</p>
                </div>
              </div>
              {card.bio && <p className="mt-3 line-clamp-2 break-words text-muted">{card.bio}</p>}
              <p className="mt-3 flex gap-4 text-xs text-muted">
                <span><b className="text-sm text-gold">{card.reputation}</b> points</span>
                <span><b className="text-sm text-fg">{card.followers}</b> {card.followers === 1 ? "follower" : "followers"}</span>
              </p>
              <div className="mt-3 flex gap-2">
                {!card.self && (card.canFollow || card.status) && (
                  <button type="button" disabled={busy} onClick={toggle} className={card.status ? "btn-ghost flex-1" : "btn-primary flex-1"}>
                    {card.status === "pending" ? "Cancel request" : card.status ? "Unfollow" : "Follow"}
                  </button>
                )}
                <Link href={href} onClick={() => setAt(null)} className="btn-ghost flex-1">View profile</Link>
              </div>
              {error && <p role="alert" className="mt-2 text-xs text-red-400">{error}</p>}
            </>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
