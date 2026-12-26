import { photoUrl, PROFILE_BUCKET } from "@/lib/photos";

export type BannerLook = {
  banner_path?: string | null; banner_preset?: string | null; banner_x: number; banner_y: number;
  banner_zoom: number; banner_effects: boolean;
};

export default function Banner({ look, src, className = "h-36 sm:h-56" }: { look: BannerLook; src?: string; className?: string }) {
  const image = src ?? (look.banner_path ? photoUrl(look.banner_path, PROFILE_BUCKET) : null);
  const position = `${look.banner_x}% ${look.banner_y}%`;
  return (
    <div data-banner={image ? "image" : look.banner_preset ?? "default"}
      className={`relative overflow-hidden ${image ? "" : `banner-${look.banner_preset ?? "default"}`} ${className}`}>
      {image && (
        <img src={image} alt="" draggable={false} className="size-full object-cover"
          style={{ objectPosition: position, transform: `scale(${look.banner_zoom / 100})`, transformOrigin: position }} />
      )}
      {look.banner_effects && (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="banner-sheen" />
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className="mote" style={{ left: `${(i * 37 + 5) % 100}%`, top: `${55 + ((i * 17) % 45)}%`, animationDelay: `${-i * 0.7}s` }} />
          ))}
        </div>
      )}
    </div>
  );
}
