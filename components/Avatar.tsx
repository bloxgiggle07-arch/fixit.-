import { photoUrl, PROFILE_BUCKET } from "@/lib/photos";

export default function Avatar({ name, path, frame, className = "size-8 text-sm" }: {
  name?: string; path?: string | null; frame?: string | null; className?: string;
}) {
  const ring = frame ? "" : "border border-gold/50";
  const picture = path ? (
    <img src={photoUrl(path, PROFILE_BUCKET)} alt="" className={`shrink-0 rounded-full object-cover ${ring} ${className}`} />
  ) : (
    <span aria-hidden className={`font-display inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-700 to-emerald-950 font-bold uppercase text-gold ${ring} ${className}`}>
      {name?.[0] ?? "?"}
    </span>
  );
  if (!frame) return picture;
  return <span data-frame={frame} className={`frame frame-${frame}`}>{picture}</span>;
}
