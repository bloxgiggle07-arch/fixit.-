/** An empty list, with a small drawing so it doesn't look broken. */
const art = {
  search: <><circle cx="52" cy="38" r="20" /><path d="M67 53l14 14" /><path d="M44 38h16" opacity=".5" /></>,
  chat: <><path d="M22 18h46v32H40L28 60V50h-6z" /><path d="M74 32h8v30h-6v9L65 62H48v-6" opacity=".5" /><path d="M34 30h22M34 39h14" opacity=".5" /></>,
  bell: <><path d="M44 54V36a16 16 0 0132 0v18l6 8H38z" /><path d="M53 68a7 7 0 0014 0M60 20v-6" /><path d="M28 30q3-9 10-13M92 30q-3-9-10-13" opacity=".5" /></>,
  trophy: <><path d="M45 14h30v20a15 15 0 01-30 0zM45 20H34q0 15 13 17M75 20h11q0 15-13 17M60 49v13M46 68h28" /></>,
  fix: <><rect x="30" y="18" width="60" height="46" rx="9" /><path d="M41 31h30M41 41h18" opacity=".5" /><circle cx="86" cy="60" r="13" className="fill-surface" /><path d="M80 60l4 4 8-8" /></>,
  lock: <><rect x="38" y="34" width="44" height="34" rx="9" /><path d="M46 34v-8a14 14 0 0128 0v8M60 47v8" /></>,
};

export default function Empty({ kind = "fix", className = "", children }: {
  kind?: keyof typeof art; className?: string; children: React.ReactNode;
}) {
  return (
    <div className={`empty ${className}`}>
      <svg viewBox="0 0 120 84" aria-hidden className="mx-auto mb-3 h-20 w-28 text-brand" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="60" cy="76" rx="38" ry="4" fill="currentColor" stroke="none" opacity=".12" />
        <path d="M14 22v8M10 26h8M102 44v8M98 48h8" className="stroke-gold" />
        {art[kind]}
      </svg>
      <div>{children}</div>
    </div>
  );
}
