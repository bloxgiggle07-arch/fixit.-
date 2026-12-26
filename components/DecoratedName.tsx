export default function DecoratedName({ name, decoration }: { name: string; decoration?: string | null }) {
  return (
    <>
      <span className={decoration === "goldname" ? "name-gold" : decoration === "starname" ? "name-star" : ""}>@{name}</span>
      {decoration === "spark" && <span aria-hidden className="name-spark">✦</span>}
    </>
  );
}
