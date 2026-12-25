export default function TrustedBadge({ show, compact = false }: { show?: boolean; compact?: boolean }) {
  if (!show) return null;
  return (
    <span title="Trusted Helper" className="ml-1.5 inline-flex items-center gap-1 rounded-full border border-brand/60 bg-brand/15 px-2 py-0.5 align-middle font-sans text-xs font-bold text-emerald-200 shadow-[0_0_12px_rgba(52,211,153,0.35)]">
      <svg viewBox="0 0 24 24" aria-hidden className="size-3.5 text-gold" fill="currentColor"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5zm-1 13.4l5.6-5.6-1.4-1.4L11 12.6 8.8 10.4l-1.4 1.4z" /></svg>
      <span className={compact ? "sr-only" : ""}>Trusted Helper</span>
    </span>
  );
}
