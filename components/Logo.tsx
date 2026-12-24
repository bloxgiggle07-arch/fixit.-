export default function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-xl font-black tracking-tight">
      <svg viewBox="0 0 32 32" aria-hidden className="size-8">
        <rect width="32" height="32" rx="9" fill="#8b5cf6" />
        <path d="M9 17l5 5 10-12" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>FIX<span className="text-brand">IT</span></span>
    </span>
  );
}
