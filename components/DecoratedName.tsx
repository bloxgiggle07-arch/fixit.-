export default function DecoratedName({ name, decoration }: { name: string; decoration?: string | null }) {
  return (
    <>
      <span className={decoration === "goldname" ? "name-gold" : decoration === "starname" ? "name-star" : decoration === "rainbow" ? "name-rainbow" : decoration === "neonname" ? "name-neon" : ""}>@{name}</span>
      {decoration === "spark" && <span aria-hidden className="name-spark">✦</span>}
    </>
  );
}
