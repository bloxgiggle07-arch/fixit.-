import Avatar from "./Avatar";
import Icon from "./Icon";
import { RARITY, type Collectible } from "@/lib/cosmetics";
import { formatDate } from "@/lib/constants";

export default function CollectibleCard({ item, unlockedAt, name, avatar }: {
  item: Collectible; unlockedAt?: string; name: string; avatar: string | null;
}) {
  const rare = item.rarity === "legendary" || item.rarity === "mythic";
  return (
    <div data-item={item.id} data-owned={unlockedAt ? "yes" : "no"} style={{ "--rarity": RARITY[item.rarity] } as React.CSSProperties}
      className={`card h-full !p-3 text-center ${unlockedAt ? "!border-[var(--rarity)] rare-glow" : "opacity-50"} ${unlockedAt && rare ? "rare-shine" : ""}`}>
      <div className="flex h-16 items-center justify-center">
        {item.kind === "card" ? <img src={`/card-frames/${item.id}.webp`} alt="" className="h-16 w-auto" />
          : item.kind === "frame" ? <Avatar name={name} path={avatar} frame={item.id} className="size-12" />
          : <Icon name={item.kind === "badge" ? "trophy" : "spark"} className="size-10 text-[var(--rarity)]" />}
      </div>
      <p className="mt-1 text-sm font-extrabold">{item.name}</p>
      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--rarity)]">{item.rarity}{item.rule === "season" && " · seasonal"}</p>
      <p className="mt-1 text-xs text-muted">{item.description}</p>
      <p className="mt-1 text-xs font-bold text-brand">{unlockedAt ? `Unlocked ${formatDate(unlockedAt)}` : "Locked"}</p>
    </div>
  );
}
