// Pure CSS fireflies: only transform and opacity move, so it stays smooth on phones.
export default function Particles() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="aurora aurora-a" />
      <div className="aurora aurora-b" />
      {Array.from({ length: 22 }, (_, i) => (
        <span key={i} className={`firefly ${i % 3 === 0 ? "firefly-gold" : ""} ${i > 11 ? "max-sm:hidden" : ""}`}
          style={{
            left: `${(i * 47 + 7) % 100}%`,
            top: `${(i * 29 + 13) % 100}%`,
            animationDelay: `${-(i * 1.7)}s`,
            animationDuration: `${11 + (i % 7) * 2}s`,
          }} />
      ))}
    </div>
  );
}
