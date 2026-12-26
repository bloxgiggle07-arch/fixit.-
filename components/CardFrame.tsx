/* Art drawn around the profile card. Cut in three so the middle can stretch to any card height. */
export default function CardFrame({ id, children }: { id: string | null; children: React.ReactNode }) {
  if (!id) return children;
  return (
    <div className="mx-auto max-w-[24rem] px-1.5">
      <div className="pt-[24%] pb-[16%]">
        <div className="relative">
          {children}
          <div aria-hidden data-card-frame={id} className={`card-frame card-frame-${id}`}>
            <span /><span /><span />
          </div>
        </div>
      </div>
    </div>
  );
}
