import { photoUrl, PROFILE_BUCKET } from "@/lib/photos";

export default function Avatar({ name, path, className = "size-8 text-sm" }: {
  name?: string; path?: string | null; className?: string;
}) {
  return path ? (
    <img src={photoUrl(path, PROFILE_BUCKET)} alt="" className={`shrink-0 rounded-full border border-gold/50 object-cover ${className}`} />
  ) : (
    <span aria-hidden className={`font-display inline-flex shrink-0 items-center justify-center rounded-full border border-gold/50 bg-gradient-to-br from-emerald-700 to-emerald-950 font-bold uppercase text-gold ${className}`}>
      {name?.[0] ?? "?"}
    </span>
  );
}
