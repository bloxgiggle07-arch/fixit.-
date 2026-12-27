"use client";

import Link from "next/link";
import { useActionState } from "react";
import Avatar from "./Avatar";
import DecoratedName from "./DecoratedName";
import { openChest, type ChestState } from "@/app/actions/chest";
import { RARITY } from "@/lib/cosmetics";

export default function Chest({ left, complete, username, avatar }: { left: number; complete: boolean; username: string; avatar: string | null }) {
  const [state, action, pending] = useActionState<ChestState>(openChest, {});
  const prize = state.prize;
  return (
    <form action={action} className="card mt-5 text-center">
      <span aria-hidden className={`block text-7xl ${pending ? "chest-shake" : left && !complete ? "chest-bob" : "opacity-50"}`}>🎁</span>
      {!complete && <p className="mt-2 font-bold" data-testid="chests-left">{left} {left === 1 ? "chest" : "chests"} to open</p>}
      {prize && !pending && (
        <div key={prize.id} role="status" className="rare-glow animate-rise mx-auto mt-4 max-w-xs rounded-2xl border-2 p-4"
          style={{ borderColor: RARITY[prize.rarity], "--rarity": RARITY[prize.rarity] } as React.CSSProperties}>
          {prize.kind === "frame" ? <Avatar name={username} path={avatar} frame={prize.id} className="size-20 text-3xl" />
            : <p className="text-2xl font-extrabold"><DecoratedName name={username} decoration={prize.id} /></p>}
          <p className="mt-3 text-lg font-extrabold">You got {prize.name}!</p>
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: RARITY[prize.rarity] }}>{prize.rarity}</p>
          <Link href="/settings/appearance" className="btn-ghost mt-3 !py-2">Equip it</Link>
        </div>
      )}
      {state.error && <p role="alert" className="mt-3 text-sm text-red-400">{state.error}</p>}
      {complete ? <p className="mt-3 text-sm text-muted">You have every chest item.</p>
        : <button disabled={pending || left < 1} className="btn-primary mt-4 w-full">{pending ? "Opening…" : "Open a chest"}</button>}
    </form>
  );
}
