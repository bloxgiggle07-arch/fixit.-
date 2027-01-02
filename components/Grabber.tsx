/** The little bar at the top of a slide-up panel. */
export default function Grabber(props: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...props} aria-hidden data-grabber className="-mt-1 mb-2 flex h-7 shrink-0 cursor-grab touch-none items-center justify-center sm:hidden">
      <span className="h-1.5 w-12 rounded-full bg-fg/25" />
    </div>
  );
}
