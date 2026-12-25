export default function Skeleton({ cards = 3, narrow = false }: { cards?: number; narrow?: boolean }) {
  return (
    <div role="status" aria-label="Loading" className={`wrap py-12 ${narrow ? "!max-w-3xl" : ""}`}>
      <div className="skeleton h-9 w-52" />
      <div className="skeleton mt-4 h-4 w-72 max-w-full" />
      <div className={`mt-8 grid gap-4 ${narrow ? "" : "md:grid-cols-2 lg:grid-cols-3"}`}>
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="card space-y-3">
            <div className="skeleton h-4 w-20" />
            <div className="skeleton h-6 w-4/5" />
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
