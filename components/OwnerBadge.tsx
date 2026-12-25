import Crown from "./Crown";

export default function OwnerBadge({ show }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-400/10 px-2 py-0.5 align-middle text-xs font-semibold text-amber-300">
      <Crown className="size-3.5" /> Owner
    </span>
  );
}
