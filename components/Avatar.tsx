import { photoUrl, PROFILE_BUCKET } from "@/lib/photos";

/** A pattern made from the username: the same person always gets the same one. */
function Pattern({ name }: { name: string }) {
  let h = 2166136261;
  for (const c of name.toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const pick = (shift: number, n: number) => (h >>> shift) % n;
  const hue = pick(0, 360);
  const colour = (turn: number, light: number) => `hsl(${(hue + turn) % 360} 72% ${light}%)`;
  const second = 40 + pick(9, 80);
  const third = 180 + pick(16, 100);
  return (
    <svg viewBox="0 0 40 40" className="size-full">
      <rect width="40" height="40" fill={colour(0, 34)} />
      <g transform={`rotate(${pick(3, 8) * 45} 20 20)`}>
        <circle cx={6 + pick(5, 10)} cy={8 + pick(11, 8)} r={13 + pick(13, 7)} fill={colour(second, 55)} />
        <rect x={16 + pick(19, 8)} y="-6" width={7 + pick(22, 8)} height="52" transform={`rotate(${20 + pick(25, 50)} 26 20)`} fill={colour(third, 62)} opacity="0.9" />
        <circle cx={24 + pick(7, 10)} cy={26 + pick(15, 9)} r={5 + pick(27, 6)} fill={colour(second, 82)} />
      </g>
    </svg>
  );
}

export default function Avatar({ name, path, frame, className = "size-8 text-sm" }: {
  name?: string; path?: string | null; frame?: string | null; className?: string;
}) {
  const ring = frame ? "" : "border border-gold/50";
  const picture = path ? (
    <img src={photoUrl(path, PROFILE_BUCKET)} alt="" className={`shrink-0 rounded-full object-cover ${ring} ${className}`} />
  ) : (
    <span aria-hidden data-pattern className={`inline-block shrink-0 overflow-hidden rounded-full ${ring} ${className}`}>
      <Pattern name={name ?? "?"} />
    </span>
  );
  if (!frame) return picture;
  return <span data-frame={frame} className={`frame frame-${frame}`}>{picture}</span>;
}
