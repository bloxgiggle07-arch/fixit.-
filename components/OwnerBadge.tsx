export default function OwnerBadge({ show }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span className="ml-2 inline-block rounded-full border border-amber-400/50 bg-amber-400/10 px-2 py-0.5 align-middle text-xs font-semibold text-amber-300">
      👑 Owner
    </span>
  );
}
